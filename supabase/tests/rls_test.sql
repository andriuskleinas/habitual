-- Access-rule tests. Run with supabase/tests/run.sh against a scratch database.
--
-- Cast: Alice owns a challenge, Bob claims her invite link, Carol is a
-- stranger, and anon is someone holding the link without signing in.
-- Every check raises (and the run stops) on the first broken rule.

\set ON_ERROR_STOP on
\set QUIET on

create function pg_temp.as_user(uid uuid) returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false);
  execute format('set role %I', case when uid is null then 'anon' else 'authenticated' end);
end;
$$;

create function pg_temp.check(ok boolean, label text) returns void
language plpgsql
as $$
begin
  if ok is not true then
    raise exception 'FAIL: %', label;
  end if;
  raise notice 'ok - %', label;
end;
$$;

-- --------------------------------------------------------------------------
-- Sign-up triggers
-- --------------------------------------------------------------------------

insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-000000000000', 'alice@example.com', 'hash', '{"name": "Alice"}'),
  ('b0000000-0000-0000-0000-000000000000', 'bob@example.com', null, '{}'),
  ('c0000000-0000-0000-0000-000000000000', 'carol@example.com', null, '{"full_name": "Carol C"}');

select pg_temp.check(
  (select name from public.users where id = 'a0000000-0000-0000-0000-000000000000') = 'Alice',
  'signup copies the name from metadata');
select pg_temp.check(
  (select name from public.users where id = 'b0000000-0000-0000-0000-000000000000') = 'bob',
  'signup falls back to the email local part');
select pg_temp.check(
  (select password_set_at is not null from public.users where id = 'a0000000-0000-0000-0000-000000000000')
  and (select password_set_at is null from public.users where id = 'b0000000-0000-0000-0000-000000000000'),
  'password_set_at is stamped only for password signups');

update auth.users set email = 'alice@new.example.com' where id = 'a0000000-0000-0000-0000-000000000000';
select pg_temp.check(
  (select email from public.users where id = 'a0000000-0000-0000-0000-000000000000') = 'alice@new.example.com',
  'an email change is mirrored into public.users');

update auth.users set email_confirmed_at = now() where id = 'c0000000-0000-0000-0000-000000000000';
select pg_temp.check((select count(*) from net.requests) = 0,
  'no Slack post without a webhook secret');
insert into vault.decrypted_secrets values ('slack_signup_webhook_url', 'https://hooks.example.test/x');
update auth.users set email_confirmed_at = now() where id = 'b0000000-0000-0000-0000-000000000000';
select pg_temp.check((select count(*) from net.requests) = 1,
  'a confirmed signup posts to Slack once the secret exists');

-- --------------------------------------------------------------------------
-- Owner
-- --------------------------------------------------------------------------

select pg_temp.as_user('a0000000-0000-0000-0000-000000000000');

insert into public.challenges (id, owner_id, title, stake_text, start_date)
  values ('11111111-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'Read daily', '€20 to Bob', (now() at time zone 'utc')::date - 5);
insert into public.buddies (challenge_id, invite_token)
  values ('11111111-0000-0000-0000-000000000000', '22222222-0000-0000-0000-000000000000');
insert into public.check_ins (challenge_id, user_id, date)
  values ('11111111-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', (now() at time zone 'utc')::date);

do $$
begin
  insert into public.check_ins (challenge_id, user_id, date)
    values ('11111111-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', (now() at time zone 'utc')::date);
  raise exception 'FAIL: a second check-in on the same day was accepted';
exception when unique_violation then
  raise notice 'ok - one check-in per challenge per day';
end
$$;

do $$
begin
  insert into public.challenges (owner_id, title)
    values ('b0000000-0000-0000-0000-000000000000', 'Pretending to be Bob');
  raise exception 'FAIL: created a challenge for someone else';
exception when insufficient_privilege then
  raise notice 'ok - cannot create a challenge owned by someone else';
end
$$;

do $$
begin
  insert into public.challenges (owner_id, title, cadence, cadence_weekday)
    values ('a0000000-0000-0000-0000-000000000000', 'Bad weekday', 'daily', 3);
  raise exception 'FAIL: a weekday was accepted on a daily challenge';
exception when check_violation then
  raise notice 'ok - cadence_weekday only allowed with weekly_on';
end
$$;

select pg_temp.check(
  (select claim_invite('22222222-0000-0000-0000-000000000000') ->> 'result') = 'owner',
  'the owner cannot claim their own invite');

-- --------------------------------------------------------------------------
-- Stranger, before anything is shared
-- --------------------------------------------------------------------------

select pg_temp.as_user('c0000000-0000-0000-0000-000000000000');

select pg_temp.check((select count(*) from public.challenges) = 0,
  'a stranger sees no challenges');
select pg_temp.check((select count(*) from public.check_ins) = 0,
  'a stranger sees no check-ins');
select pg_temp.check((select count(*) from public.buddies) = 0,
  'a stranger sees no invite tokens');
select pg_temp.check((select count(*) from public.users) = 1,
  'users can read only their own profile row');
select pg_temp.check(
  reactions_for_challenge('11111111-0000-0000-0000-000000000000') is null,
  'reactions_for_challenge returns nothing to a stranger');

update public.challenges set title = 'hijacked' where id = '11111111-0000-0000-0000-000000000000';
reset role;
select pg_temp.check(
  (select title from public.challenges where id = '11111111-0000-0000-0000-000000000000') = 'Read daily',
  'a stranger cannot edit someone else''s challenge');

-- --------------------------------------------------------------------------
-- Anonymous visitor holding the link
-- --------------------------------------------------------------------------

select pg_temp.as_user(null);

select pg_temp.check((select count(*) from public.challenges) = 0,
  'anon cannot list challenges');
select pg_temp.check(
  (select challenge_by_invite('22222222-0000-0000-0000-000000000000') ->> 'owner_name') = 'Alice',
  'the invite token opens the buddy view, with the owner''s name');
select pg_temp.check(
  challenge_by_invite('99999999-0000-0000-0000-000000000000') is null,
  'a wrong token opens nothing');

do $$
begin
  perform claim_invite('22222222-0000-0000-0000-000000000000');
  raise exception 'FAIL: anon could call claim_invite';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot claim an invite';
end
$$;

-- --------------------------------------------------------------------------
-- Buddy
-- --------------------------------------------------------------------------

select pg_temp.as_user('b0000000-0000-0000-0000-000000000000');

select pg_temp.check(
  (select claim_invite('22222222-0000-0000-0000-000000000000') ->> 'result') = 'claimed',
  'a signed-in user can claim the invite');
select pg_temp.check(
  (select claim_invite('22222222-0000-0000-0000-000000000000') ->> 'result') = 'already',
  'claiming twice is idempotent');
select pg_temp.check((select count(*) from public.challenges) = 1,
  'a claimed buddy can see the challenge');
select pg_temp.check((select count(*) from public.check_ins) = 1,
  'a claimed buddy can see its check-ins');

insert into public.reactions (challenge_id, from_user_id, type, message)
  values ('11111111-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000000', 'cheer', 'Go!');
select pg_temp.check(
  (select reactions_for_challenge('11111111-0000-0000-0000-000000000000') -> 0 ->> 'from_name') = 'bob',
  'reactions_for_challenge shows the reactor''s name to a buddy');

do $$
begin
  insert into public.check_ins (challenge_id, user_id, date)
    values ('11111111-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000000', (now() at time zone 'utc')::date);
  raise exception 'FAIL: a buddy logged a check-in on someone else''s challenge';
exception when insufficient_privilege then
  raise notice 'ok - only the owner can check in';
end
$$;

do $$
begin
  insert into public.reactions (challenge_id, from_user_id, type)
    values ('11111111-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'nudge');
  raise exception 'FAIL: reacted as someone else';
exception when insufficient_privilege then
  raise notice 'ok - reactions are always from the signed-in user';
end
$$;

-- --------------------------------------------------------------------------
-- A second person opening the same, already-claimed link
-- --------------------------------------------------------------------------

select pg_temp.as_user('c0000000-0000-0000-0000-000000000000');
select pg_temp.check(
  (select claim_invite('22222222-0000-0000-0000-000000000000') ->> 'result') = 'claimed',
  'a shared link still converts a second buddy');
select pg_temp.check((select count(*) from public.challenges) = 1,
  'the second buddy can now see the challenge');

reset role;
select pg_temp.check(
  (select count(*) from public.buddies where challenge_id = '11111111-0000-0000-0000-000000000000') = 2,
  'the second buddy got their own row');

-- --------------------------------------------------------------------------
-- Keep-alive heartbeat
-- --------------------------------------------------------------------------

select pg_temp.as_user(null);

select pg_temp.check(keepalive('github') is not null,
  'anon can call keepalive()');

do $$
begin
  perform * from private.heartbeat;
  raise exception 'FAIL: anon read the heartbeat table directly';
exception when insufficient_privilege then
  raise notice 'ok - the heartbeat table is only reachable through the RPC';
end
$$;

reset role;
select pg_temp.check(
  (select count(*) = 1 and bool_and(source = 'github') from private.heartbeat),
  'keepalive() updates the single heartbeat row in place');

-- --------------------------------------------------------------------------
-- Check-in rules (the phone apps write here directly)
-- --------------------------------------------------------------------------

select pg_temp.as_user('a0000000-0000-0000-0000-000000000000');

create function pg_temp.try_check_in(day date) returns boolean
language plpgsql
as $$
begin
  insert into public.check_ins (challenge_id, user_id, date)
    values ('11111111-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', day);
  return true;
exception when insufficient_privilege then
  return false;
end;
$$;

select pg_temp.check(not pg_temp.try_check_in((now() at time zone 'utc')::date - 2),
  'a past day cannot be filled in');
select pg_temp.check(not pg_temp.try_check_in((now() at time zone 'utc')::date + 1),
  'a future day cannot be filled in');

update public.check_ins set value = 99;
delete from public.check_ins;
select pg_temp.check(
  (select count(*) = 1 and max(value) = 1 from public.check_ins),
  'a logged check-in cannot be edited or deleted');

-- --------------------------------------------------------------------------
-- Objectionable text
-- --------------------------------------------------------------------------

do $$
begin
  insert into public.challenges (owner_id, title)
    values ('a0000000-0000-0000-0000-000000000000', 'Kill... YOURSELF!');
  raise exception 'FAIL: objectionable title accepted';
exception when check_violation then
  raise notice 'ok - objectionable text is rejected, whatever the punctuation';
end
$$;
insert into public.challenges (id, owner_id, title, start_date)
  values ('33333333-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000',
    'Skyscraper sketches', (now() at time zone 'utc')::date);
select pg_temp.check(
  exists (select 1 from public.challenges where title = 'Skyscraper sketches'),
  'ordinary words are left alone');

reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('d0000000-0000-0000-0000-000000000000', 'dave@example.com', '{"name": "kys"}');
select pg_temp.check(
  (select name is null from public.users where id = 'd0000000-0000-0000-0000-000000000000'),
  'an objectionable sign-up name is blanked without breaking sign-up');

-- --------------------------------------------------------------------------
-- Push
-- --------------------------------------------------------------------------

select pg_temp.as_user('a0000000-0000-0000-0000-000000000000');
select register_push_token('ExponentPushToken[alice]', 'ios');
do $$
begin
  perform * from public.push_tokens;
  raise exception 'FAIL: push tokens are readable';
exception when insufficient_privilege then
  raise notice 'ok - push tokens cannot be read back';
end
$$;

select pg_temp.as_user('b0000000-0000-0000-0000-000000000000');
insert into public.reactions (id, challenge_id, from_user_id, type, message)
  values ('44444444-0000-0000-0000-000000000000', '11111111-0000-0000-0000-000000000000',
    'b0000000-0000-0000-0000-000000000000', 'note', 'a private note');
reset role;
select pg_temp.check(
  (select count(*) = 1 and bool_and(body -> 0 ->> 'body' = 'bob left you a note')
     and bool_and(body::text not like '%private note%')
   from net.requests where url like 'https://exp.host/%'),
  'a reaction pushes to the owner''s phone, without the note''s text');

-- --------------------------------------------------------------------------
-- Reporting and blocking
-- --------------------------------------------------------------------------

select pg_temp.as_user(null);
do $$
begin
  perform report_content('spam', null, '44444444-0000-0000-0000-000000000000');
  raise exception 'FAIL: anon could report';
exception when insufficient_privilege then
  raise notice 'ok - reporting needs an account';
end
$$;

select pg_temp.as_user('d0000000-0000-0000-0000-000000000000');
select pg_temp.check(
  report_content('spam', null, '44444444-0000-0000-0000-000000000000') = 'not_found'
  and block_author('44444444-0000-0000-0000-000000000000') = 'not_found',
  'a stranger cannot report or block over something they can''t see');

select pg_temp.as_user('c0000000-0000-0000-0000-000000000000');
select pg_temp.check(
  report_content('harassment', 'rude', '44444444-0000-0000-0000-000000000000') = 'reported'
  and report_content('harassment', 'again', '44444444-0000-0000-0000-000000000000') = 'reported',
  'a buddy can report a reaction, and repeating it is harmless');
select pg_temp.check(
  jsonb_array_length(reactions_for_challenge('11111111-0000-0000-0000-000000000000')) = 1,
  'a reported reaction disappears for the person who reported it');
do $$
begin
  perform * from public.reports;
  raise exception 'FAIL: reports are readable';
exception when insufficient_privilege then
  raise notice 'ok - reports are not readable through the API';
end
$$;
reset role;
select pg_temp.check(
  (select count(*) = 1 and bool_and(snapshot = 'a private note') from public.reports),
  'one report is stored, with what was said');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000000');
select pg_temp.check(
  block_author('44444444-0000-0000-0000-000000000000') = 'blocked',
  'an owner can block the author of a reaction');
select pg_temp.check(
  jsonb_array_length(reactions_for_challenge('11111111-0000-0000-0000-000000000000')) = 0,
  'everything a blocked person wrote disappears');
select pg_temp.check(
  (select count(*) = 1 and bool_and(name = 'bob') from my_blocks()),
  'my_blocks lists who you blocked');
select pg_temp.check(
  (select count(*) from public.buddies
   where challenge_id = '11111111-0000-0000-0000-000000000000') = 1,
  'blocking removes only the blocked buddy');
select pg_temp.check(
  challenge_by_invite('22222222-0000-0000-0000-000000000000') is null,
  'blocking kills the old invite link');
select set_config('test.new_token', (select invite_token::text from public.buddies
  where challenge_id = '11111111-0000-0000-0000-000000000000' limit 1), false);

select pg_temp.as_user('b0000000-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.challenges) = 0,
  'a blocked buddy loses the challenge');
select pg_temp.check(
  claim_invite(current_setting('test.new_token')::uuid) ->> 'result' = 'not_found'
  and challenge_by_invite(current_setting('test.new_token')::uuid) is null,
  'the new link is dead for the blocked person too');

select pg_temp.as_user('c0000000-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from public.challenges) = 1,
  'other buddies keep watching');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000000');
select unblock_user('b0000000-0000-0000-0000-000000000000');
select pg_temp.check((select count(*) from my_blocks()) = 0, 'unblocking works');

-- --------------------------------------------------------------------------
-- Account deletion
-- --------------------------------------------------------------------------

select pg_temp.as_user(null);
do $$
begin
  perform delete_account();
  raise exception 'FAIL: anon could call delete_account';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot call delete_account';
end
$$;

select pg_temp.as_user('c0000000-0000-0000-0000-000000000000');
select delete_account();
reset role;
select pg_temp.check(
  not exists (select 1 from auth.users where id = 'c0000000-0000-0000-0000-000000000000')
  and not exists (select 1 from public.users where id = 'c0000000-0000-0000-0000-000000000000'),
  'deleting an account removes the sign-in and the profile');
select pg_temp.check(
  (select count(*) = 1 and bool_and(reporter_id is null) from public.reports),
  'their report survives without their name');
select pg_temp.check(
  (select status = 'pending' and buddy_user_id is null from public.buddies
   where invite_token = current_setting('test.new_token')::uuid),
  'the owner''s invite link is open again');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000000');
select delete_account();
reset role;
select pg_temp.check(
  (select count(*) from public.challenges) = 0
  and (select count(*) from public.check_ins) = 0
  and (select count(*) from public.push_tokens) = 0
  and exists (select 1 from public.users where id = 'b0000000-0000-0000-0000-000000000000'),
  'an owner''s data goes with them, and nobody else''s does');

\echo 'All access-rule tests passed.'

