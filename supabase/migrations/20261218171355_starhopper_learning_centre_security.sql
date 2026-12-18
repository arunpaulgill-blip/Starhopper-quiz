begin;

create policy starhopper_topic_attempts_member_insert
  on public.starhopper_topic_attempts for insert to authenticated
  with check (
    public.starhopper_is_family_member(family_id)
    and exists (
      select 1 from public.starhopper_students s
      where s.id = starhopper_topic_attempts.student_id
        and s.family_id = starhopper_topic_attempts.family_id
    )
    and exists (
      select 1 from public.starhopper_topics t
      where t.id = starhopper_topic_attempts.topic_id
        and t.family_id = starhopper_topic_attempts.family_id
    )
    and exists (
      select 1 from public.starhopper_question_bank q
      where q.id = starhopper_topic_attempts.question_id
        and q.family_id = starhopper_topic_attempts.family_id
        and q.topic_id = starhopper_topic_attempts.topic_id
    )
  );
grant insert on public.starhopper_topic_attempts to authenticated;

alter function public.starhopper_record_topic_attempt(uuid,uuid,uuid,uuid,boolean,boolean) security invoker;
revoke all on function public.starhopper_record_topic_attempt(uuid,uuid,uuid,uuid,boolean,boolean) from public, anon;
grant execute on function public.starhopper_record_topic_attempt(uuid,uuid,uuid,uuid,boolean,boolean) to authenticated;

commit;
