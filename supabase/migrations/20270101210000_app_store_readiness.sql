-- App-store readiness.
--
-- The phone apps talk to Supabase directly, so anything that used to be true
-- only because a Next.js server action said so has to be true here. On top of
-- that, both stores ask for account deletion, and for reporting, blocking and
-- filtering wherever people can write to each other.

-- --------------------------------------------------------------------------
-- Check-ins: today only, and never edited
-- --------------------------------------------------------------------------

-- The day being logged must be today (UTC, like every date in the app) and
-- inside the challenge's window. Yesterday stays open until 06:00 UTC so a
-- check-in tapped offline just before midnight still lands.
create function private.check_in_allowed(cid uuid, day date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.challenges c
    where c.id = cid
      and c.owner_id = (select auth.uid())
      and day >= c.start_date
      and (c.end_date is null or day <= c.end_date)
      and day <= (now() at time zone 'utc')::date
      and day >= ((now() at time zone 'utc') - interval '6 hours')::date
  );
$$;
revoke execute on function private.check_in_allowed(uuid, date) from public;
grant execute on function private.check_in_allowed(uuid, date) to authenticated;

alter policy check_ins_insert_owner on public.check_ins
  with check (
    user_id = (select auth.uid())
    and private.check_in_allowed(challenge_id, date)
  );

-- A streak you can edit isn't a streak. Nothing in the app used these.
-- (Deleting a challenge still removes its check-ins through the foreign key.)
drop policy check_ins_update_owner on public.check_ins;
drop policy check_ins_delete_owner on public.check_ins;

-- Length and range limits that lived in the server actions. NOT VALID: they
-- bind every new write without failing on rows that predate them.
alter table public.challenges
  add constraint challenges_title_length
    check (char_length(btrim(title)) between 3 and 120) not valid,
  add constraint challenges_stake_length
    check (stake_text is null or char_length(stake_text) <= 400) not valid,
  add constraint challenges_daily_target_range
    check (daily_target between 1 and 100000) not valid,
  add constraint challenges_dates_ordered
    check (end_date is null or end_date >= start_date) not valid;
alter table public.check_ins
  add constraint check_ins_note_length
    check (note is null or char_length(note) <= 500) not valid,
  add constraint check_ins_value_range
    check (value between 0 and 100000) not valid;
alter table public.reactions
  add constraint reactions_message_length
    check (message is null or char_length(message) <= 500) not valid;

-- --------------------------------------------------------------------------
-- Objectionable text
-- --------------------------------------------------------------------------

-- A starter list, matched on whole words. It's a table so terms can be added
-- from the SQL editor without a migration.
create table private.blocked_terms (
  term text primary key check (term = lower(btrim(term)) and term <> '')
);
revoke all on table private.blocked_terms from public, anon, authenticated;

insert into private.blocked_terms (term) values
  ('kill yourself'), ('kys'), ('go die'), ('hang yourself'),
  ('i will kill you'), ('i will rape you'), ('rape you'),
  ('faggot'), ('nigger'), ('nigga'), ('kike'), ('spic'), ('chink'), ('tranny'),
  ('retard'), ('cunt'), ('whore'), ('child porn'), ('send nudes');

create function private.is_objectionable(txt text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- Punctuation and runs of whitespace collapse to single spaces, so
  -- "Kill... yourself!" matches the same entry as "kill yourself".
  select txt is not null and exists (
    select 1 from private.blocked_terms t
    where position(
      ' ' || t.term || ' '
      in ' ' || btrim(regexp_replace(lower(txt), '[^[:alnum:]]+', ' ', 'g')) || ' '
    ) > 0
  );
$$;
revoke execute on function private.is_objectionable(text) from public;

-- One trigger function for every table people write text into. The columns to
-- check are passed as trigger arguments.
create function private.reject_objectionable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  col text;
begin
  foreach col in array tg_argv loop
    if private.is_objectionable(to_jsonb(new) ->> col) then
      raise exception 'That wording isn''t allowed on Habitual. Try rephrasing it.'
        using errcode = 'check_violation';
    end if;
  end loop;
  return new;
end;
$$;
revoke execute on function private.reject_objectionable() from public;

create trigger reject_objectionable
  before insert or update of title, stake_text, target_unit on public.challenges
  for each row execute function private.reject_objectionable('title', 'stake_text', 'target_unit');
create trigger reject_objectionable
  before insert or update of note on public.check_ins
  for each row execute function private.reject_objectionable('note');
create trigger reject_objectionable
  before insert or update of message on public.reactions
  for each row execute function private.reject_objectionable('message');
-- Update only: raising on insert would break sign-up (the row is written by a
-- trigger on auth.users), so a bad sign-up name is blanked below instead.
create trigger reject_objectionable
  before update of name, surname, nickname on public.users
  for each row execute function private.reject_objectionable('name', 'surname', 'nickname');

create function private.blank_objectionable_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_objectionable(new.name) then
    new.name := null;
  end if;
  return new;
end;
$$;
revoke execute on function private.blank_objectionable_name() from public;
create trigger blank_objectionable_name
  before insert on public.users
  for each row execute function private.blank_objectionable_name();

-- --------------------------------------------------------------------------
-- Blocking
-- --------------------------------------------------------------------------

create table public.user_blocks (
  blocker_id uuid not null references public.users (id) on delete cascade,
  blocked_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);
alter table public.user_blocks enable row level security;
-- Reached only through the RPCs below, so a blocked person can't find out.
revoke all on table public.user_blocks from public, anon, authenticated;

create function private.blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks ub
    where (ub.blocker_id = a and ub.blocked_id = b)
       or (ub.blocker_id = b and ub.blocked_id = a)
  );
$$;
revoke execute on function private.blocked_between(uuid, uuid) from public;

-- Is the signed-in user on the wrong side of a block with this challenge's owner?
create function private.blocked_from_challenge(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.challenges c
    where c.id = cid
      and private.blocked_between(c.owner_id, (select auth.uid()))
  );
$$;
revoke execute on function private.blocked_from_challenge(uuid) from public;
grant execute on function private.blocked_from_challenge(uuid) to authenticated;

alter policy reactions_insert_identified on public.reactions
  with check (
    from_user_id = (select auth.uid())
    and private.can_view_challenge(challenge_id)
    and not private.blocked_from_challenge(challenge_id)
  );

-- Cut every tie between two people.
create function private.apply_block(p_blocker uuid, p_blocked uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid;
begin
  insert into public.user_blocks (blocker_id, blocked_id)
    values (p_blocker, p_blocked)
    on conflict do nothing;

  -- They were watching mine: remove them and change the link, because the old
  -- one still opens the challenge for anybody holding it. Other buddies are
  -- attached by account, so they keep watching.
  for cid in
    select distinct b.challenge_id
    from public.buddies b
    join public.challenges c on c.id = b.challenge_id
    where c.owner_id = p_blocker and b.buddy_user_id = p_blocked
  loop
    delete from public.buddies
      where challenge_id = cid and buddy_user_id = p_blocked;
    update public.buddies set invite_token = gen_random_uuid()
      where challenge_id = cid;
    if not exists (select 1 from public.buddies where challenge_id = cid) then
      insert into public.buddies (challenge_id) values (cid);
    end if;
  end loop;

  -- I was watching theirs: step away, leaving their link in working order.
  update public.buddies b
    set buddy_user_id = null, status = 'pending'
    from public.challenges c
    where c.id = b.challenge_id
      and c.owner_id = p_blocked
      and b.buddy_user_id = p_blocker;
end;
$$;
revoke execute on function private.apply_block(uuid, uuid) from public;

-- Who wrote this reaction, or owns this challenge, as far as the caller is
-- allowed to see it. Null when they can't.
create function private.visible_author(p_reaction_id uuid, p_challenge_id uuid, p_token uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_reaction_id is not null then (
      select r.from_user_id from public.reactions r
      where r.id = p_reaction_id
        and (private.can_view_challenge(r.challenge_id)
             or exists (select 1 from public.buddies b
                        where b.challenge_id = r.challenge_id and b.invite_token = p_token))
    )
    else (
      select c.owner_id from public.challenges c
      where c.id = p_challenge_id
        and (private.can_view_challenge(c.id)
             or exists (select 1 from public.buddies b
                        where b.challenge_id = c.id and b.invite_token = p_token))
    )
  end;
$$;
revoke execute on function private.visible_author(uuid, uuid, uuid) from public;

-- Block the author of a reaction, or the owner of a challenge you're watching.
create function public.block_author(
  p_reaction_id uuid default null,
  p_challenge_id uuid default null,
  p_token uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  them uuid;
begin
  if me is null then return 'unauthenticated'; end if;
  them := private.visible_author(p_reaction_id, p_challenge_id, p_token);
  if them is null then return 'not_found'; end if;
  if them = me then return 'self'; end if;
  perform private.apply_block(me, them);
  return 'blocked';
end;
$$;

create function public.my_blocks()
returns table (user_id uuid, name text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select ub.blocked_id, coalesce(u.name, 'Someone'), ub.created_at
  from public.user_blocks ub
  join public.users u on u.id = ub.blocked_id
  where ub.blocker_id = (select auth.uid())
  order by ub.created_at desc;
$$;

create function public.unblock_user(p_user_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.user_blocks
  where blocker_id = (select auth.uid()) and blocked_id = p_user_id;
$$;

-- --------------------------------------------------------------------------
-- Reporting
-- --------------------------------------------------------------------------

create table public.reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid references public.users (id) on delete set null,
  reported_user_id uuid references public.users (id) on delete set null,
  challenge_id     uuid references public.challenges (id) on delete set null,
  reaction_id      uuid references public.reactions (id) on delete set null,
  reason           text not null check (reason in ('harassment', 'hate', 'sexual', 'self_harm', 'spam', 'other')),
  details          text check (details is null or char_length(details) <= 1000),
  -- What it said at the time, so editing or deleting it doesn't end the report.
  snapshot         text,
  status           text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at       timestamptz not null default now()
);
create unique index reports_once_per_reaction on public.reports (reporter_id, reaction_id)
  where reaction_id is not null;
create unique index reports_once_per_challenge on public.reports (reporter_id, challenge_id)
  where reaction_id is null;
create index reports_reported_user_idx on public.reports (reported_user_id);
create index reports_challenge_idx on public.reports (challenge_id);
create index reports_reaction_idx on public.reports (reaction_id);
create index reports_open_idx on public.reports (created_at) where status = 'open';
alter table public.reports enable row level security;
-- Written through the RPC, read from the Supabase dashboard.
revoke all on table public.reports from public, anon, authenticated;

create function public.report_content(
  p_reason text,
  p_details text default null,
  p_reaction_id uuid default null,
  p_challenge_id uuid default null,
  p_token uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  them uuid;
  v_challenge uuid := p_challenge_id;
  v_snapshot text;
  v_id uuid;
  webhook_url text;
begin
  if me is null then return 'unauthenticated'; end if;
  them := private.visible_author(p_reaction_id, p_challenge_id, p_token);
  if them is null then return 'not_found'; end if;
  if them = me then return 'self'; end if;

  if p_reaction_id is not null then
    select r.challenge_id, r.message into v_challenge, v_snapshot
      from public.reactions r where r.id = p_reaction_id;
  else
    select concat_ws(' | ', c.title, c.stake_text) into v_snapshot
      from public.challenges c where c.id = p_challenge_id;
  end if;

  insert into public.reports
    (reporter_id, reported_user_id, challenge_id, reaction_id, reason, details, snapshot)
  values
    (me, them, v_challenge, p_reaction_id, p_reason, nullif(btrim(p_details), ''), v_snapshot)
  on conflict do nothing
  returning id into v_id;

  -- Tell whoever moderates, if a webhook is set up. Ids only, no personal data.
  if v_id is not null then
    begin
      select decrypted_secret into webhook_url
        from vault.decrypted_secrets where name = 'slack_moderation_webhook_url';
      if webhook_url is not null then
        perform net.http_post(
          url := webhook_url,
          headers := '{"Content-Type": "application/json"}'::jsonb,
          body := jsonb_build_object('text',
            format(':rotating_light: New %s report on Habitual: %s', p_reason, v_id))
        );
      end if;
    exception when others then
      raise warning 'moderation webhook failed: %', sqlerrm;
    end;
  end if;

  return 'reported';
end;
$$;

-- Should this viewer see this reaction? Hidden for everyone once the
-- challenge's owner blocks the author, and for a viewer who blocked or
-- reported it themselves.
create function private.reaction_visible(p_reaction_id uuid, p_author uuid, p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not private.blocked_between(p_owner, p_author)
    and not exists (
      select 1 from public.user_blocks ub
      where ub.blocker_id = (select auth.uid()) and ub.blocked_id = p_author
    )
    and not exists (
      select 1 from public.reports rp
      where rp.reaction_id = p_reaction_id and rp.reporter_id = (select auth.uid())
    );
$$;
revoke execute on function private.reaction_visible(uuid, uuid, uuid) from public;

-- --------------------------------------------------------------------------
-- Existing RPCs, now block-aware and carrying the ids reporting needs
-- --------------------------------------------------------------------------

create or replace function public.reactions_for_challenge(p_challenge_id uuid)
returns jsonb
language sql
stable security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.challenges c
      where c.id = p_challenge_id
        and (
          c.owner_id = (select auth.uid())
          or exists (
            select 1 from public.buddies b
            where b.challenge_id = c.id
              and b.buddy_user_id = (select auth.uid())
              and b.status = 'claimed'
          )
        )
    )
    then coalesce(
      (
        select jsonb_agg(
                 jsonb_build_object(
                   'id', r.id,
                   'type', r.type,
                   'message', r.message,
                   'from_name', ru.name,
                   'is_mine', r.from_user_id = (select auth.uid()),
                   'created_at', r.created_at
                 )
                 order by r.created_at desc
               )
        from public.reactions r
        join public.challenges c on c.id = r.challenge_id
        left join public.users ru on ru.id = r.from_user_id
        where r.challenge_id = p_challenge_id
          and private.reaction_visible(r.id, r.from_user_id, c.owner_id)
      ),
      '[]'::jsonb
    )
    else null
  end;
$$;

create or replace function public.challenge_by_invite(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'id', c.id,
    'title', c.title,
    'cadence', c.cadence,
    'cadence_weekday', c.cadence_weekday,
    'daily_target', c.daily_target,
    'total_target', c.total_target,
    'target_unit', c.target_unit,
    'start_date', c.start_date,
    'end_date', c.end_date,
    'allowance_mode', c.allowance_mode,
    'allowance_value', c.allowance_value,
    'max_misses_in_row', c.max_misses_in_row,
    'stake_text', c.stake_text,
    'owner_name', u.name,
    'invite_status', b.status,
    'buddy_claimed', (b.buddy_user_id is not null),
    'viewer_is_owner', (c.owner_id = (select auth.uid())),
    'viewer_is_buddy', exists (
      select 1 from public.buddies b2
      where b2.challenge_id = c.id
        and b2.buddy_user_id = (select auth.uid())
        and b2.status = 'claimed'
    ),
    'check_ins', coalesce(
      (
        select jsonb_agg(
                 jsonb_build_object('date', ci.date, 'value', ci.value, 'note', ci.note)
                 order by ci.date desc
               )
        from public.check_ins ci
        where ci.challenge_id = c.id
      ),
      '[]'::jsonb
    ),
    'reactions', coalesce(
      (
        select jsonb_agg(
                 jsonb_build_object(
                   'id', r.id,
                   'type', r.type,
                   'message', r.message,
                   'from_name', ru.name,
                   'is_mine', coalesce(r.from_user_id = (select auth.uid()), false),
                   'created_at', r.created_at
                 )
                 order by r.created_at desc
               )
        from public.reactions r
        left join public.users ru on ru.id = r.from_user_id
        where r.challenge_id = c.id
          and private.reaction_visible(r.id, r.from_user_id, c.owner_id)
      ),
      '[]'::jsonb
    )
  )
  from public.buddies b
  join public.challenges c on c.id = b.challenge_id
  left join public.users u on u.id = c.owner_id
  where b.invite_token = p_token
    and not private.blocked_between(c.owner_id, (select auth.uid()))
  limit 1;
$function$;

create or replace function public.claim_invite(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_buddy_id uuid;
  v_existing uuid;
  v_challenge uuid;
  v_owner uuid;
begin
  if v_uid is null then
    return jsonb_build_object('result', 'unauthenticated');
  end if;

  select b.id, b.buddy_user_id, c.id, c.owner_id
    into v_buddy_id, v_existing, v_challenge, v_owner
  from public.buddies b
  join public.challenges c on c.id = b.challenge_id
  where b.invite_token = p_token
  limit 1;

  -- A block looks exactly like a dead link, from either side.
  if v_challenge is null or private.blocked_between(v_owner, v_uid) then
    return jsonb_build_object('result', 'not_found');
  end if;

  -- You can't be your own accountability buddy.
  if v_owner = v_uid then
    return jsonb_build_object('result', 'owner', 'challenge_id', v_challenge);
  end if;

  -- Already a buddy on this challenge (this row or any other) — idempotent.
  if exists (
    select 1 from public.buddies b2
    where b2.challenge_id = v_challenge
      and b2.buddy_user_id = v_uid
  ) then
    return jsonb_build_object('result', 'already', 'challenge_id', v_challenge);
  end if;

  if v_existing is null then
    -- The invite slot is open: fill it (the classic single-buddy claim).
    update public.buddies
      set buddy_user_id = v_uid, status = 'claimed'
      where id = v_buddy_id;
  else
    -- Slot already taken by someone else: attach this user as an additional
    -- buddy so any share of the link still converts into a real relationship.
    insert into public.buddies (challenge_id, buddy_user_id, status)
      values (v_challenge, v_uid, 'claimed');
  end if;

  return jsonb_build_object('result', 'claimed', 'challenge_id', v_challenge);
end;
$$;

-- --------------------------------------------------------------------------
-- Push notifications
-- --------------------------------------------------------------------------

create table public.push_tokens (
  token      text primary key check (token ~ '^Expo(nent)?PushToken\[.+\]$'),
  user_id    uuid not null references public.users (id) on delete cascade,
  platform   text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
revoke all on table public.push_tokens from public, anon, authenticated;

-- A phone belongs to whoever signed in on it last.
create function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then return; end if;
  insert into public.push_tokens (token, user_id, platform)
    values (p_token, (select auth.uid()), p_platform)
    on conflict (token) do update
      set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

create function public.unregister_push_token(p_token text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.push_tokens
  where token = p_token and user_id = (select auth.uid());
$$;

-- A buddy's cheer is the product working, so the owner hears about it. The
-- note's text stays out of the notification: it shows on a locked screen and
-- travels through Expo, Apple and Google.
create function private.push_on_reaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_title text;
  v_from text;
  v_messages jsonb;
begin
  select c.owner_id, c.title into v_owner, v_title
    from public.challenges c where c.id = new.challenge_id;
  if v_owner is null or v_owner = new.from_user_id then return new; end if;

  select coalesce(u.name, 'Your buddy') into v_from
    from public.users u where u.id = new.from_user_id;

  select jsonb_agg(jsonb_build_object(
      'to', t.token,
      'title', v_title,
      'body', v_from || case new.type
        when 'cheer' then ' cheered you on'
        when 'nudge' then ' nudged you'
        when 'reward' then ' sent you a reward'
        else ' left you a note' end,
      'sound', 'default',
      'channelId', 'buddies',
      'data', jsonb_build_object('url', '/challenge/' || new.challenge_id)
    ))
    into v_messages
    from public.push_tokens t where t.user_id = v_owner;

  if v_messages is not null then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := v_messages
    );
  end if;
  return new;
exception when others then
  -- Never lose the reaction over its notification.
  raise warning 'push failed: %', sqlerrm;
  return new;
end;
$$;
revoke execute on function private.push_on_reaction() from public;
create trigger push_on_reaction
  after insert on public.reactions
  for each row execute function private.push_on_reaction();

-- --------------------------------------------------------------------------
-- Account deletion
-- --------------------------------------------------------------------------

-- Removes the sign-in itself. Every table above hangs off public.users, which
-- hangs off auth.users, so the profile, challenges, check-ins, reactions,
-- blocks and push tokens all go with it. Reports survive without the name.
create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Not signed in.' using errcode = 'insufficient_privilege';
  end if;
  -- Reopen invite slots they'd claimed, so the owner's link keeps working.
  update public.buddies set buddy_user_id = null, status = 'pending'
    where buddy_user_id = me;
  delete from auth.users where id = me;
end;
$$;

-- --------------------------------------------------------------------------
-- Who may call what. Supabase grants new public functions to everyone by
-- default, so take that away first.
-- --------------------------------------------------------------------------

revoke execute on function public.block_author(uuid, uuid, uuid) from public, anon;
revoke execute on function public.my_blocks() from public, anon;
revoke execute on function public.unblock_user(uuid) from public, anon;
revoke execute on function public.report_content(text, text, uuid, uuid, uuid) from public, anon;
revoke execute on function public.register_push_token(text, text) from public, anon;
revoke execute on function public.unregister_push_token(text) from public, anon;
revoke execute on function public.delete_account() from public, anon;

grant execute on function public.block_author(uuid, uuid, uuid) to authenticated;
grant execute on function public.my_blocks() to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.report_content(text, text, uuid, uuid, uuid) to authenticated;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;
grant execute on function public.delete_account() to authenticated;
