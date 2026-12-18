begin;

alter table public.starhopper_weekly_approvals
  drop constraint starhopper_weekly_approvals_decision_check,
  add constraint starhopper_weekly_approvals_decision_check
    check (decision = any (array['approved','revision_required','rejected']::text[]));

alter table public.starhopper_weekly_reviews
  drop constraint starhopper_weekly_reviews_outcome_check,
  add constraint starhopper_weekly_reviews_outcome_check
    check (outcome = any (array['approved','revision_required','rejected']::text[]));

alter table public.starhopper_weekly_materials
  drop constraint starhopper_weekly_materials_material_type_check,
  add constraint starhopper_weekly_materials_material_type_check
    check (material_type = any (array['question_paper','answer_sheet','worksheet']::text[]));

alter table public.starhopper_lessons
  add column source_pages jsonb not null default '[]'::jsonb;

drop policy if exists starhopper_weekly_materials_read on public.starhopper_weekly_materials;
create policy starhopper_weekly_materials_read
  on public.starhopper_weekly_materials for select to authenticated
  using (
    (material_type in ('question_paper','worksheet') and public.starhopper_is_family_member(family_id))
    or (material_type = 'answer_sheet' and public.starhopper_is_family_owner(family_id))
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('starhopper-worksheets', 'StarHopper worksheets', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp']),
  ('starhopper-textbook-pages', 'StarHopper textbook pages', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy starhopper_worksheets_member_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'starhopper-worksheets'
    and public.starhopper_is_family_member(((storage.foldername(name))[1])::uuid)
  );
create policy starhopper_worksheets_owner_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'starhopper-worksheets'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );
create policy starhopper_worksheets_owner_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'starhopper-worksheets'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  )
  with check (
    bucket_id = 'starhopper-worksheets'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );
create policy starhopper_worksheets_owner_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'starhopper-worksheets'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );

create policy starhopper_textbook_pages_member_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'starhopper-textbook-pages'
    and public.starhopper_is_family_member(((storage.foldername(name))[1])::uuid)
  );
create policy starhopper_textbook_pages_owner_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'starhopper-textbook-pages'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );
create policy starhopper_textbook_pages_owner_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'starhopper-textbook-pages'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  )
  with check (
    bucket_id = 'starhopper-textbook-pages'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );
create policy starhopper_textbook_pages_owner_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'starhopper-textbook-pages'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );

commit;
