begin;

-- Learning plan configuration is separate from the existing StarHopper family tables.
create table public.starhopper_learning_settings (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.starhopper_families(id) on delete cascade,
  student_id uuid not null references public.starhopper_students(id) on delete cascade,
  official_start_date date not null,
  exam_period_end date not null default date '2027-03-31',
  plan_paused boolean not null default false,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint starhopper_learning_settings_date_check check (exam_period_end >= official_start_date),
  constraint starhopper_learning_settings_family_student_key unique (family_id, student_id)
);

alter table public.starhopper_lessons
  add column learning_objective text not null default '',
  add column oral_questions jsonb not null default '[]'::jsonb,
  add column independent_practice text not null default '',
  add column parent_guidance_hi text not null default '';

alter table public.starhopper_topics
  add column prerequisite_topic_id uuid references public.starhopper_topics(id) on delete set null;

alter table public.starhopper_weekly_plan
  alter column topic_id drop not null,
  add column scheduled_on date,
  add column duration_minutes integer not null default 20,
  add column status text not null default 'pending',
  add column updated_at timestamptz not null default now(),
  add constraint starhopper_weekly_plan_duration_check check (duration_minutes between 1 and 60),
  add constraint starhopper_weekly_plan_status_check check (status = any (array['pending','completed','missed']::text[]));

alter table public.starhopper_learning_sessions
  add column plan_item_id uuid references public.starhopper_weekly_plan(id) on delete set null;

alter table public.starhopper_topic_performance
  add column current_difficulty smallint not null default 1,
  add column independent_correct_streak smallint not null default 0,
  add column consecutive_incorrect smallint not null default 0,
  add constraint starhopper_topic_performance_difficulty_check check (current_difficulty between 1 and 3),
  add constraint starhopper_topic_performance_streaks_check check (independent_correct_streak >= 0 and consecutive_incorrect >= 0);

create table public.starhopper_activity_history (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.starhopper_families(id) on delete cascade,
  plan_item_id uuid references public.starhopper_weekly_plan(id) on delete set null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action = any (array['created','rescheduled','repeated','completed','missed','paused','resumed']::text[])),
  old_week_id uuid references public.starhopper_learning_weeks(id) on delete set null,
  new_week_id uuid references public.starhopper_learning_weeks(id) on delete set null,
  old_scheduled_on date,
  new_scheduled_on date,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.starhopper_weekly_materials (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.starhopper_families(id) on delete cascade,
  student_id uuid not null references public.starhopper_students(id) on delete restrict,
  week_id uuid not null references public.starhopper_learning_weeks(id) on delete restrict,
  material_type text not null check (material_type = any (array['question_paper','answer_sheet']::text[])),
  title text not null,
  storage_path text not null,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.starhopper_topic_attempts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.starhopper_families(id) on delete cascade,
  student_id uuid not null references public.starhopper_students(id) on delete cascade,
  topic_id uuid not null references public.starhopper_topics(id) on delete cascade,
  question_id uuid not null references public.starhopper_question_bank(id) on delete restrict,
  difficulty smallint not null check (difficulty between 1 and 3),
  is_correct boolean not null,
  hint_used boolean not null default false,
  attempted_at timestamptz not null default now()
);

create index starhopper_activity_history_family_created_idx
  on public.starhopper_activity_history (family_id, created_at desc);
create index starhopper_weekly_materials_week_idx
  on public.starhopper_weekly_materials (family_id, week_id, created_at desc);
create index starhopper_topic_attempts_topic_time_idx
  on public.starhopper_topic_attempts (student_id, topic_id, attempted_at desc);

alter table public.starhopper_learning_settings enable row level security;
alter table public.starhopper_activity_history enable row level security;
alter table public.starhopper_weekly_materials enable row level security;
alter table public.starhopper_topic_attempts enable row level security;

create policy starhopper_learning_settings_member_read
  on public.starhopper_learning_settings for select to authenticated
  using (public.starhopper_is_family_member(family_id));
create policy starhopper_learning_settings_owner_insert
  on public.starhopper_learning_settings for insert to authenticated
  with check (public.starhopper_is_family_owner(family_id) and updated_by = (select auth.uid()));
create policy starhopper_learning_settings_owner_update
  on public.starhopper_learning_settings for update to authenticated
  using (public.starhopper_is_family_owner(family_id))
  with check (public.starhopper_is_family_owner(family_id) and updated_by = (select auth.uid()));

create policy starhopper_activity_history_member_read
  on public.starhopper_activity_history for select to authenticated
  using (public.starhopper_is_family_member(family_id));
create policy starhopper_activity_history_member_insert
  on public.starhopper_activity_history for insert to authenticated
  with check (public.starhopper_is_family_member(family_id) and actor_id = (select auth.uid()));

create policy starhopper_weekly_materials_read
  on public.starhopper_weekly_materials for select to authenticated
  using (
    (material_type = 'question_paper' and public.starhopper_is_family_member(family_id))
    or (material_type = 'answer_sheet' and public.starhopper_is_family_owner(family_id))
  );
create policy starhopper_weekly_materials_owner_insert
  on public.starhopper_weekly_materials for insert to authenticated
  with check (public.starhopper_is_family_owner(family_id) and uploaded_by = (select auth.uid()));
create policy starhopper_weekly_materials_owner_update
  on public.starhopper_weekly_materials for update to authenticated
  using (public.starhopper_is_family_owner(family_id))
  with check (public.starhopper_is_family_owner(family_id) and uploaded_by = (select auth.uid()));

create policy starhopper_topic_attempts_member_read
  on public.starhopper_topic_attempts for select to authenticated
  using (public.starhopper_is_family_member(family_id));

grant select, insert, update on public.starhopper_learning_settings to authenticated;
grant select, insert on public.starhopper_activity_history to authenticated;
grant select, insert, update on public.starhopper_weekly_materials to authenticated;
grant select on public.starhopper_topic_attempts to authenticated;
grant select, insert, update on public.starhopper_weekly_plan to authenticated;
grant select, insert on public.starhopper_learning_sessions to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('starhopper-question-papers', 'StarHopper question papers', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp']),
  ('starhopper-answer-sheets', 'StarHopper answer sheets', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy starhopper_question_papers_member_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'starhopper-question-papers'
    and public.starhopper_is_family_member(((storage.foldername(name))[1])::uuid)
  );
create policy starhopper_question_papers_owner_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'starhopper-question-papers'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );
create policy starhopper_question_papers_owner_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'starhopper-question-papers'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  )
  with check (
    bucket_id = 'starhopper-question-papers'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );
create policy starhopper_question_papers_owner_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'starhopper-question-papers'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );

create policy starhopper_answer_sheets_owner_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'starhopper-answer-sheets'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
  );
create policy starhopper_answer_sheets_owner_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'starhopper-answer-sheets'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );
create policy starhopper_answer_sheets_owner_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'starhopper-answer-sheets'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  )
  with check (
    bucket_id = 'starhopper-answer-sheets'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
    and ((storage.foldername(name))[2] = (select (auth.uid())::text))
  );
create policy starhopper_answer_sheets_owner_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'starhopper-answer-sheets'
    and public.starhopper_is_family_owner(((storage.foldername(name))[1])::uuid)
  );

create or replace function public.starhopper_record_topic_attempt(
  p_family_id uuid,
  p_student_id uuid,
  p_topic_id uuid,
  p_question_id uuid,
  p_is_correct boolean,
  p_hint_used boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_question_difficulty smallint;
  v_performance public.starhopper_topic_performance%rowtype;
begin
  if auth.uid() is null or not public.starhopper_is_family_member(p_family_id) then
    raise exception 'Family access is required.';
  end if;

  if not exists (
    select 1
    from public.starhopper_students s
    join public.starhopper_topics t on t.family_id = s.family_id
    where s.id = p_student_id and s.family_id = p_family_id and t.id = p_topic_id
  ) then
    raise exception 'The topic is not part of this student family.';
  end if;

  select q.difficulty into v_question_difficulty
  from public.starhopper_question_bank q
  where q.id = p_question_id and q.family_id = p_family_id
    and q.topic_id = p_topic_id and q.active;
  if v_question_difficulty is null then
    raise exception 'This practice question is unavailable.';
  end if;

  insert into public.starhopper_topic_performance as tp
    (family_id, student_id, topic_id, attempts, correct, needs_revision, mastery_level,
     current_difficulty, independent_correct_streak, consecutive_incorrect, last_assessed_at, updated_at)
  values
    (p_family_id, p_student_id, p_topic_id, 1,
     case when p_is_correct and not p_hint_used then 1 else 0 end,
     false, 0, 1,
     case when p_is_correct and not p_hint_used then 1 else 0 end,
     case when p_is_correct then 0 else 1 end,
     now(), now())
  on conflict (student_id, topic_id) do update
  set attempts = tp.attempts + 1,
      correct = tp.correct + case when p_is_correct and not p_hint_used then 1 else 0 end,
      independent_correct_streak =
        case when p_is_correct and not p_hint_used then tp.independent_correct_streak + 1 else 0 end,
      consecutive_incorrect = case when p_is_correct then 0 else tp.consecutive_incorrect + 1 end,
      current_difficulty = case
        when p_is_correct and not p_hint_used and tp.independent_correct_streak >= 1
          then least(3, tp.current_difficulty + 1)
        when not p_is_correct and tp.consecutive_incorrect >= 1
          then greatest(1, tp.current_difficulty - 1)
        else tp.current_difficulty
      end,
      needs_revision = case
        when not p_is_correct and tp.consecutive_incorrect >= 1 then true
        when p_is_correct and not p_hint_used and tp.independent_correct_streak >= 1 then false
        else tp.needs_revision
      end,
      mastery_level = case
        when p_is_correct and not p_hint_used and tp.independent_correct_streak >= 1
          then least(5, tp.mastery_level + 1)
        when not p_is_correct and tp.consecutive_incorrect >= 1
          then greatest(0, tp.mastery_level - 1)
        else tp.mastery_level
      end,
      last_assessed_at = now(),
      updated_at = now()
  returning * into v_performance;

  insert into public.starhopper_topic_attempts
    (family_id, student_id, topic_id, question_id, difficulty, is_correct, hint_used)
  values
    (p_family_id, p_student_id, p_topic_id, p_question_id, v_question_difficulty, p_is_correct, p_hint_used);

  return jsonb_build_object(
    'difficulty', v_performance.current_difficulty,
    'needsRevision', v_performance.needs_revision,
    'independentCorrectStreak', v_performance.independent_correct_streak,
    'consecutiveIncorrect', v_performance.consecutive_incorrect,
    'independentCorrect', p_is_correct and not p_hint_used
  );
end;
$function$;

revoke all on function public.starhopper_record_topic_attempt(uuid,uuid,uuid,uuid,boolean,boolean) from public, anon;
grant execute on function public.starhopper_record_topic_attempt(uuid,uuid,uuid,uuid,boolean,boolean) to authenticated;

create or replace function public.starhopper_complete_activity(
  p_plan_item_id uuid,
  p_child_reflection text default ''
) returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $function$
declare
  v_item public.starhopper_weekly_plan%rowtype;
  v_week public.starhopper_learning_weeks%rowtype;
  v_session_id uuid;
  v_paused boolean;
begin
  select * into v_item from public.starhopper_weekly_plan where id = p_plan_item_id;
  if not found or not public.starhopper_is_family_member(v_item.family_id) then
    raise exception 'This activity is unavailable.';
  end if;

  select * into v_week from public.starhopper_learning_weeks where id = v_item.week_id;
  select coalesce(s.plan_paused, false) into v_paused
  from public.starhopper_learning_settings s
  where s.family_id = v_item.family_id and s.student_id = v_week.student_id;
  if coalesce(v_paused, false) then raise exception 'The learning plan is paused.'; end if;
  if v_item.status = 'completed' then raise exception 'This activity is already complete.'; end if;

  update public.starhopper_weekly_plan set status = 'completed', updated_at = now()
  where id = p_plan_item_id;

  insert into public.starhopper_learning_sessions
    (family_id, week_id, student_id, topic_id, plan_item_id, session_date, activity_type, completed, child_reflection)
  values
    (v_item.family_id, v_item.week_id, v_week.student_id, v_item.topic_id, v_item.id,
     coalesce(v_item.scheduled_on, current_date), v_item.activity_type, true, coalesce(p_child_reflection, ''))
  returning id into v_session_id;

  insert into public.starhopper_activity_history
    (family_id, plan_item_id, actor_id, action, old_week_id, new_week_id, old_scheduled_on, new_scheduled_on)
  values
    (v_item.family_id, v_item.id, auth.uid(), 'completed', v_item.week_id, v_item.week_id, v_item.scheduled_on, v_item.scheduled_on);

  return v_session_id;
end;
$function$;

revoke all on function public.starhopper_complete_activity(uuid,text) from public, anon;
grant execute on function public.starhopper_complete_activity(uuid,text) to authenticated;

create or replace function public.starhopper_reschedule_activity(
  p_plan_item_id uuid,
  p_new_week_id uuid,
  p_new_day smallint,
  p_new_scheduled_on date
) returns void
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $function$
declare
  v_item public.starhopper_weekly_plan%rowtype;
  v_week public.starhopper_learning_weeks%rowtype;
begin
  select * into v_item from public.starhopper_weekly_plan where id = p_plan_item_id;
  if not found or not public.starhopper_is_family_member(v_item.family_id) then
    raise exception 'This activity is unavailable.';
  end if;
  if v_item.status = 'completed' then raise exception 'Completed activities cannot be rescheduled.'; end if;
  if p_new_day < 1 or p_new_day > 6 then raise exception 'Choose a study day from 1 to 6.'; end if;

  select * into v_week from public.starhopper_learning_weeks
  where id = p_new_week_id and family_id = v_item.family_id and student_id = (
    select student_id from public.starhopper_learning_weeks where id = v_item.week_id
  );
  if not found or p_new_scheduled_on < v_week.starts_on or p_new_scheduled_on > v_week.ends_on then
    raise exception 'Choose a date inside one of this student’s learning weeks.';
  end if;

  update public.starhopper_weekly_plan
  set week_id = p_new_week_id, day_of_week = p_new_day, scheduled_on = p_new_scheduled_on,
      status = 'pending', updated_at = now()
  where id = p_plan_item_id;

  insert into public.starhopper_activity_history
    (family_id, plan_item_id, actor_id, action, old_week_id, new_week_id, old_scheduled_on, new_scheduled_on)
  values
    (v_item.family_id, v_item.id, auth.uid(), 'rescheduled', v_item.week_id, p_new_week_id,
     v_item.scheduled_on, p_new_scheduled_on);
end;
$function$;

revoke all on function public.starhopper_reschedule_activity(uuid,uuid,smallint,date) from public, anon;
grant execute on function public.starhopper_reschedule_activity(uuid,uuid,smallint,date) to authenticated;

create or replace function public.starhopper_repeat_activity(
  p_plan_item_id uuid,
  p_new_week_id uuid,
  p_new_day smallint,
  p_new_scheduled_on date
) returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $function$
declare
  v_item public.starhopper_weekly_plan%rowtype;
  v_week public.starhopper_learning_weeks%rowtype;
  v_new_id uuid;
begin
  select * into v_item from public.starhopper_weekly_plan where id = p_plan_item_id;
  if not found or not public.starhopper_is_family_member(v_item.family_id) then
    raise exception 'This activity is unavailable.';
  end if;
  if p_new_day < 1 or p_new_day > 6 then raise exception 'Choose a study day from 1 to 6.'; end if;

  select * into v_week from public.starhopper_learning_weeks
  where id = p_new_week_id and family_id = v_item.family_id and student_id = (
    select student_id from public.starhopper_learning_weeks where id = v_item.week_id
  );
  if not found or p_new_scheduled_on < v_week.starts_on or p_new_scheduled_on > v_week.ends_on then
    raise exception 'Choose a date inside one of this student’s learning weeks.';
  end if;

  insert into public.starhopper_weekly_plan
    (family_id, week_id, topic_id, day_of_week, activity_type, instructions, display_order,
     scheduled_on, duration_minutes, status)
  values
    (v_item.family_id, p_new_week_id, v_item.topic_id, p_new_day, v_item.activity_type,
     v_item.instructions, v_item.display_order, p_new_scheduled_on, v_item.duration_minutes, 'pending')
  returning id into v_new_id;

  insert into public.starhopper_activity_history
    (family_id, plan_item_id, actor_id, action, old_week_id, new_week_id, old_scheduled_on, new_scheduled_on,
     details)
  values
    (v_item.family_id, v_item.id, auth.uid(), 'repeated', v_item.week_id, p_new_week_id,
     v_item.scheduled_on, p_new_scheduled_on, jsonb_build_object('new_plan_item_id', v_new_id));

  return v_new_id;
end;
$function$;

revoke all on function public.starhopper_repeat_activity(uuid,uuid,smallint,date) from public, anon;
grant execute on function public.starhopper_repeat_activity(uuid,uuid,smallint,date) to authenticated;

commit;
