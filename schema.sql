-- Sistem Pelaporan Rujukan Pasien WBP - Kanwil Ditjenpas Banten
-- Jalankan seluruh skrip ini pada SQL Editor project Supabase baru.
create extension if not exists pgcrypto;

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text unique not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.units(code,name) values
('UPT-01','LAPAS KELAS I TANGERANG'),
('UPT-02','LAPAS KELAS II A CILEGON'),
('UPT-03','LAPAS KELAS II A SERANG'),
('UPT-04','LAPAS KELAS II A TANGERANG'),
('UPT-05','LAPAS KELAS III RANGKASBITUNG'),
('UPT-06','LAPAS PEMUDA KELAS II A TANGERANG'),
('UPT-07','LAPAS PEREMPUAN KELAS II A TANGERANG'),
('UPT-08','LAPAS TERBUKA KELAS II B CIANGIR'),
('UPT-09','LPKA KELAS I TANGERANG'),
('UPT-10','RUTAN KELAS I TANGERANG'),
('UPT-11','RUTAN KELAS II B PANDEGLANG'),
('UPT-12','RUTAN KELAS II B SERANG')
on conflict (code) do update set name=excluded.name;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('KANWIL','UPT')),
  unit_id uuid references public.units(id),
  created_at timestamptz not null default now(),
  constraint profile_role_unit_check check (
    (role='KANWIL' and unit_id is null) or (role='UPT' and unit_id is not null)
  )
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id),
  referral_date date not null,
  patient_name text not null,
  register_number text,
  case_description text,
  gender text check (gender in ('L','P')),
  age integer check (age between 0 and 120),
  legal_status text,
  diagnosis text not null,
  referral_area text,
  referral_type text not null check (referral_type in ('DARURAT','TERENCANA')),
  care_type text not null check (care_type in ('RAWAT JALAN','RAWAT INAP')),
  hospital_name text not null,
  letter_number text,
  care_status text,
  document_url text,
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists referrals_unit_date_idx on public.referrals(unit_id,referral_date);
create index if not exists referrals_date_idx on public.referrals(referral_date);

create or replace function public.current_user_role()
returns text language sql stable security definer set search_path=public
as $$ select role from public.profiles where id=auth.uid() $$;
create or replace function public.current_user_unit()
returns uuid language sql stable security definer set search_path=public
as $$ select unit_id from public.profiles where id=auth.uid() $$;
create or replace function public.is_kanwil()
returns boolean language sql stable security definer set search_path=public
as $$ select coalesce(public.current_user_role()='KANWIL',false) $$;

alter table public.units enable row level security;
alter table public.profiles enable row level security;
alter table public.referrals enable row level security;

drop policy if exists "authenticated read units" on public.units;
create policy "authenticated read units" on public.units for select to authenticated using (true);
drop policy if exists "read own profile or kanwil" on public.profiles;
create policy "read own profile or kanwil" on public.profiles for select to authenticated using (id=auth.uid() or public.is_kanwil());
drop policy if exists "kanwil manage profiles" on public.profiles;
create policy "kanwil manage profiles" on public.profiles for all to authenticated using (public.is_kanwil()) with check (public.is_kanwil());

drop policy if exists "read referrals by role" on public.referrals;
create policy "read referrals by role" on public.referrals for select to authenticated
using (public.is_kanwil() or unit_id=public.current_user_unit());
drop policy if exists "insert referrals by role" on public.referrals;
create policy "insert referrals by role" on public.referrals for insert to authenticated
with check ((public.is_kanwil() or unit_id=public.current_user_unit()) and created_by=auth.uid());
drop policy if exists "update referrals by role" on public.referrals;
create policy "update referrals by role" on public.referrals for update to authenticated
using (public.is_kanwil() or unit_id=public.current_user_unit())
with check (public.is_kanwil() or unit_id=public.current_user_unit());
drop policy if exists "delete referrals by role" on public.referrals;
create policy "delete referrals by role" on public.referrals for delete to authenticated
using (public.is_kanwil() or unit_id=public.current_user_unit());

grant usage on schema public to authenticated;
grant select on public.units to authenticated;
grant select,insert,update,delete on public.referrals to authenticated;
grant select,insert,update,delete on public.profiles to authenticated;

-- Buat akun melalui Authentication > Users di Supabase.
-- Kemudian daftarkan profil masing-masing akun melalui SQL Editor:
-- INSERT INTO public.profiles(id,full_name,role,unit_id)
-- VALUES ('UUID_USER_AUTH','Nama Petugas','UPT',
--         (SELECT id FROM public.units WHERE code='UPT-01'));
-- Untuk akun Kanwil, gunakan role 'KANWIL' dan unit_id NULL.
-- Jangan pernah mengaktifkan pendaftaran publik untuk aplikasi internal ini.

-- Penyimpanan dokumen pendukung bersifat PRIVATE (bukan public bucket).
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('referral-documents','referral-documents',false,10485760,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['application/pdf','image/jpeg','image/png'];

drop policy if exists "read referral files by unit" on storage.objects;
create policy "read referral files by unit" on storage.objects for select to authenticated
using (bucket_id='referral-documents' and (public.is_kanwil() or (storage.foldername(name))[1]=public.current_user_unit()::text));
drop policy if exists "upload referral files by unit" on storage.objects;
create policy "upload referral files by unit" on storage.objects for insert to authenticated
with check (bucket_id='referral-documents' and (public.is_kanwil() or (storage.foldername(name))[1]=public.current_user_unit()::text));
drop policy if exists "delete referral files by unit" on storage.objects;
create policy "delete referral files by unit" on storage.objects for delete to authenticated
using (bucket_id='referral-documents' and (public.is_kanwil() or (storage.foldername(name))[1]=public.current_user_unit()::text));
