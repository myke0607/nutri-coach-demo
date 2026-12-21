-- Nutri-Sport · schéma Supabase.
-- À exécuter une fois dans Supabase > SQL Editor > New query > Run.
-- Remplace l'ancien schéma Nutri Coach : les anciennes tables et leurs données sont supprimées.

-- ========== NETTOYAGE DE L'ANCIEN SCHÉMA ==========
drop trigger if exists on_auth_user_created on auth.users;
drop policy if exists nc_storage_access on storage.objects;
drop policy if exists ns_storage_access on storage.objects;
drop table if exists gifts, photos, messages, entries, weights, clients, profiles cascade;
drop function if exists is_coach() cascade;
drop function if exists my_client_id() cascade;
drop function if exists handle_new_user() cascade;
drop function if exists claim_invite(text) cascade;
drop function if exists gift_status(text) cascade;
drop function if exists inscription(jsonb, jsonb, text, text) cascade;
drop function if exists protect_client() cascade;

-- ========== TABLES ==========
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  role text not null default 'client' check (role in ('coach', 'client'))
);

-- Un élève : créé à la fin du questionnaire, ou par Myfit depuis son espace (avec un code d'invitation)
create table clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users on delete set null,
  email text,
  invite_code text unique,                       -- créé par Myfit, sert une fois
  prenom text not null,
  nom text not null default '',
  sexe text not null default 'H' check (sexe in ('H', 'F')),
  age int not null default 30,
  taille int not null default 170,               -- mesures
  poids numeric not null default 70,
  activite numeric not null default 1.55,
  objectif text not null default 'maintien' check (objectif in ('deficit', 'maintien', 'surplus')),
  -- Réponses du questionnaire
  tranche_age text,                              -- '18', '25', '35', '45', '55'
  cible numeric,                                 -- poids visé (kg)
  freins text[] not null default '{}',
  temps text,                                    -- '15', '30', '99' (minutes en cuisine)
  repas int check (repas between 3 and 6),
  exclus text[] not null default '{}',
  essai text,
  -- Formule et accès
  plan text check (plan in ('recettes', 'programme', 'coaching')),
  gift text,                                     -- code de l'accès offert utilisé
  paye_le timestamptz,                           -- retour de Whop (?paye=1), sans vérification par webhook pour l'instant
  depuis date not null default current_date,
  created_at timestamptz not null default now()
);

create table weights (
  id bigint generated always as identity primary key,
  client_id uuid not null references clients on delete cascade,
  day date not null,
  kg numeric not null,
  unique (client_id, day)
);

-- Aliments et recettes du programme (valeurs pour 100 g)
create table entries (
  id bigint generated always as identity primary key,
  client_id uuid not null references clients on delete cascade,
  weekday int not null check (weekday between 0 and 6),   -- 0 = lundi
  meal text not null check (meal in ('pdj', 'cm', 'dej', 'cap', 'din', 'cs')),
  food text not null,
  grams numeric not null check (grams > 0),
  p numeric not null, c numeric not null, l numeric not null,
  rid text,                                      -- recette (id dans src/lib/recipes.js, ex. r50)
  por numeric                                    -- portions de la recette
);

create table messages (
  id bigint generated always as identity primary key,
  client_id uuid not null references clients on delete cascade,
  sender text not null check (sender in ('coach', 'client')),
  body text,
  audio_path text,                               -- bucket voice
  dur numeric,                                   -- durée du vocal (s)
  created_at timestamptz not null default now()
);

create table photos (
  client_id uuid not null references clients on delete cascade,
  kind text not null check (kind in ('avant', 'apres')),
  path text not null,                            -- bucket photos
  primary key (client_id, kind)
);

-- Accès offerts par Myfit : un code, une formule, pour qui, et l'élève qui l'a utilisé
create table gifts (
  code text primary key check (code ~ '^[A-Z0-9]{6}$'),
  plan text not null check (plan in ('recettes', 'programme', 'coaching')),
  label text not null,                           -- pour qui
  used_by uuid references clients on delete set null,
  created_at timestamptz not null default now()
);

-- ========== FONCTIONS ==========
create function is_coach() returns boolean
language sql security definer stable set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'coach') $$;

create function my_client_id() returns uuid
language sql security definer stable set search_path = public as
$$ select id from clients where user_id = auth.uid() $$;

create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as
$$ begin insert into profiles (id, email) values (new.id, new.email); return new; end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Comptes déjà créés avant ce schéma (par exemple celui de Myfit) : ils reçoivent leur profil
insert into profiles (id, email) select id, email from auth.users on conflict (id) do nothing;

-- Élève ajouté par Myfit : à la création de son compte, le code d'invitation lie le compte à sa fiche
create function claim_invite(code text) returns uuid
language plpgsql security definer set search_path = public as
$$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if my_client_id() is not null then raise exception 'already_client'; end if;
  perform set_config('ns.trusted', 'on', true);   -- autorise ce changement malgré protect_client()
  update clients set user_id = auth.uid(), invite_code = null,
         email = (select email from auth.users where id = auth.uid())
   where invite_code = upper(trim(claim_invite.code)) and user_id is null
   returning id into cid;
  if cid is null then raise exception 'invalid_code'; end if;
  return cid;
end
$$;

-- Questionnaire : vérifie un code d'accès offert avant la création du compte, sans exposer la table
create function gift_status(code text) returns table (plan text, used boolean)
language sql security definer stable set search_path = public as
$$ select g.plan, g.used_by is not null from gifts g where g.code = upper(trim(gift_status.code)) $$;

-- Fin du questionnaire : crée la fiche de l'élève connecté avec ses réponses, sa première journée,
-- le message d'accueil de Myfit (formule Coaching) et, s'il y en a un, utilise le code d'accès offert.
create function inscription(p jsonb, day jsonb, welcome text, gift_code text) returns uuid
language plpgsql security definer set search_path = public as
$$
declare cid uuid; g gifts;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  cid := my_client_id();
  if cid is not null then return cid; end if;   -- déjà inscrit : rien à refaire
  if gift_code is not null then
    select * into g from gifts where code = upper(trim(gift_code)) for update;
    if g.code is null or g.used_by is not null then raise exception 'gift_unavailable'; end if;
  end if;
  insert into clients (user_id, email, prenom, sexe, age, taille, poids, activite, objectif,
                       tranche_age, cible, freins, temps, repas, exclus, essai, plan, gift)
  values (auth.uid(), (select email from auth.users where id = auth.uid()),
          left(trim(p->>'prenom'), 30), p->>'sexe', (p->>'age')::int, (p->>'taille')::int,
          (p->>'poids')::numeric, (p->>'activite')::numeric, p->>'objectif',
          p->>'tranche_age', nullif(p->>'cible', '')::numeric,
          coalesce(array(select jsonb_array_elements_text(p->'freins')), '{}'),
          p->>'temps', nullif(p->>'repas', '')::int,
          coalesce(array(select jsonb_array_elements_text(p->'exclus')), '{}'),
          p->>'essai', coalesce(g.plan, p->>'plan'), g.code)
  returning id into cid;
  if g.code is not null then update gifts set used_by = cid where code = g.code; end if;
  insert into weights (client_id, day, kg) values (cid, current_date, (p->>'poids')::numeric);
  insert into entries (client_id, weekday, meal, food, grams, p, c, l, rid, por)
    select cid, (e->>'weekday')::int, e->>'meal', e->>'food', (e->>'grams')::numeric,
           (e->>'p')::numeric, (e->>'c')::numeric, (e->>'l')::numeric, e->>'rid', (e->>'por')::numeric
      from jsonb_array_elements(coalesce(day, '[]')) e;
  if welcome is not null and coalesce(g.plan, p->>'plan') = 'coaching' then
    insert into messages (client_id, sender, body) values (cid, 'coach', welcome);
  end if;
  return cid;
end
$$;

revoke execute on function claim_invite(text), inscription(jsonb, jsonb, text, text) from public, anon;
grant execute on function claim_invite(text), inscription(jsonb, jsonb, text, text) to authenticated;
grant execute on function gift_status(text) to anon, authenticated;

-- ========== DROITS ==========
-- Les projets Supabase récents ne donnent plus de droits par défaut sur les nouvelles tables :
-- les comptes connectés reçoivent ici l'accès aux tables, que la RLS filtre ensuite ligne par ligne.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on profiles, clients, weights, entries, messages, photos, gifts to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function is_coach(), my_client_id() to anon, authenticated;

-- ========== RLS ==========
alter table profiles enable row level security;
alter table clients  enable row level security;
alter table weights  enable row level security;
alter table entries  enable row level security;
alter table messages enable row level security;
alter table photos   enable row level security;
alter table gifts    enable row level security;

create policy profiles_read on profiles for select using (id = auth.uid() or is_coach());

create policy clients_coach on clients for all using (is_coach()) with check (is_coach());
create policy clients_self_read on clients for select using (user_id = auth.uid());
create policy clients_self_update on clients for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- L'élève change son profil et la date de paiement, mais ni sa formule, ni son accès offert, ni son compte
create function protect_client() returns trigger
language plpgsql set search_path = public as
$$
begin
  if auth.uid() is not null and not is_coach() and coalesce(current_setting('ns.trusted', true), '') <> 'on' and (new.user_id is distinct from old.user_id or new.invite_code is distinct from old.invite_code
     or new.plan is distinct from old.plan or new.gift is distinct from old.gift or new.email is distinct from old.email) then
    raise exception 'protected_column';
  end if;
  return new;
end
$$;
create trigger clients_protect before update on clients for each row execute function protect_client();

create policy weights_access on weights for all
  using (is_coach() or client_id = my_client_id()) with check (is_coach() or client_id = my_client_id());
create policy entries_access on entries for all
  using (is_coach() or client_id = my_client_id()) with check (is_coach() or client_id = my_client_id());
create policy photos_access on photos for all
  using (is_coach() or client_id = my_client_id()) with check (is_coach() or client_id = my_client_id());

create policy messages_coach on messages for all using (is_coach()) with check (is_coach());
create policy messages_client_read on messages for select using (client_id = my_client_id());
create policy messages_client_send on messages for insert
  with check (client_id = my_client_id() and sender = 'client');

-- Seule Myfit voit et gère les codes ; le questionnaire passe par gift_status() et inscription()
create policy gifts_coach on gifts for all using (is_coach()) with check (is_coach());

-- ========== STOCKAGE (photos et vocaux, buckets privés) ==========
-- Chemins : <id de l'élève>/<fichier>
insert into storage.buckets (id, name, public) values ('photos', 'photos', false), ('voice', 'voice', false)
on conflict (id) do update set public = false;

create policy ns_storage_access on storage.objects for all
  using (bucket_id in ('photos', 'voice') and (is_coach() or (storage.foldername(name))[1] = my_client_id()::text))
  with check (bucket_id in ('photos', 'voice') and (is_coach() or (storage.foldername(name))[1] = my_client_id()::text));

-- ========== TEMPS RÉEL (messages, pesées, programme, photos, fiches, accès offerts) ==========
do $$
declare t text;
begin
  foreach t in array array['messages', 'weights', 'entries', 'gifts', 'clients', 'photos'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;

-- ========== COMPTE COACH (à faire une fois) ==========
-- 1) Myfit crée son compte : Supabase > Authentication > Users > Add user (e-mail + mot de passe).
-- 2) Puis, avec son e-mail :
-- update profiles set role = 'coach' where email = 'MAIL_DE_MYFIT';
