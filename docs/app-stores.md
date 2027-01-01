# Publishing Habitual on the App Store and Google Play

The app is in [`mobile/`](../mobile). This is what's left to do, in order, plus the text and
answers each store asks for. Store rules change, so check anything marked † before you submit.

## 1. Put the backend live

The order matters: the new website calls database functions that the migration creates.

1. Apply `supabase/migrations/20270101210000_app_store_readiness.sql`, then rename the file to the
   version Supabase records (see `AGENTS.md`).
2. Merge to `main`, which deploys the website with `/privacy`, `/terms`, `/support` and
   `/delete-account`.
3. In Supabase → Authentication → URL Configuration, add `habitual://**` to the redirect URLs.
   Without it, emailed links open the website instead of the app.
4. Set up your own email sender in Supabase → Authentication → SMTP. The built-in one is only meant
   for testing and sends very few emails an hour.
5. In Vercel, set `NEXT_PUBLIC_SUPPORT_EMAIL` to an address you read, then redeploy.
6. Optional: add a `slack_moderation_webhook_url` secret to Supabase Vault to get reports in Slack.

Read the privacy policy and terms before they go live. They describe what the code does, and
haven't had a legal review.

## 2. Create the accounts

- **Apple Developer Program** (paid yearly)
- **Google Play Console** (paid once)
- **Expo** (free plan is enough to start)

Decide on the app's id first. It's `com.andriuskleinas.habitual` in `src/lib/app-ids.ts` and
`mobile/app.config.ts`, and **can never change after the first release**.

## 3. Connect Expo and build

Nothing needs to be installed on your computer: Expo builds both apps on its servers.

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest init
```

Paste the project id it prints into `EAS_PROJECT_ID` in `mobile/app.config.ts`. Then add these three
to the **development**, **preview** and **production** environments at expo.dev → your project →
Environment variables:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `EXPO_PUBLIC_SITE_URL`

For push on Android, create a Firebase project with an Android app using the same id. Upload its
`google-services.json` to Expo as a file variable called `GOOGLE_SERVICES_JSON`, and its service
account key under Credentials → Android → FCM V1. iOS push is set up during the first build.

```bash
npx eas-cli@latest build --profile preview --platform all
```

Install that on real phones and go through the checklist in section 7.

## 4. Let invite links open the app

After the first builds exist, set these in Vercel and redeploy:

- `APPLE_TEAM_ID`: developer.apple.com → Membership
- `ANDROID_CERT_SHA256`: Play Console → Test and release → App integrity → **app signing key**
  (not the upload key)

Check that `/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json` both load.

## 5. Store listing

| Field | Text |
|---|---|
| Name | Habitual: Habits with a Buddy |
| Subtitle (Apple) | Streaks with a stake |
| Short description (Google) | Set a challenge, name a stake, and let a friend watch you keep it. |
| Keywords (Apple) | habit,tracker,streak,accountability,challenge,goal,routine,friend,daily,motivation,discipline |
| Category | Apple: Productivity, then Health & Fitness. Google: Productivity |
| Support URL | `https://habitual-app-kappa.vercel.app/support` |
| Privacy policy | `https://habitual-app-kappa.vercel.app/privacy` |
| Account deletion (Google) | `https://habitual-app-kappa.vercel.app/delete-account` |

**Description**

> Solo habit trackers are easy to abandon. You miss a day, nothing happens, and no one notices.
>
> Habitual puts a friend in the loop. Set a challenge, name what you lose if you quit, and send one
> link. Your buddy sees every day you keep and every day you miss. They can cheer you on, nudge you
> or leave a note, and they can watch without an account.
>
> • Daily, weekday, weekly, fortnightly or monthly challenges
> • Tick it off, hit a number each time, or work toward a total
> • Choose how many skips you're allowed before the challenge is lost
> • Log without a connection, and it sends when you're back online
> • Reminders only on days something is still due
> • No ads and no tracking
>
> The stake is a promise between friends. Habitual never handles money.

**Images.** `mobile/store/` has the Play icon and feature graphic; rebuild them with
`npm run assets`. Take screenshots from the preview build with sample data: Today, a challenge, a
buddy's view, the new challenge form. Apple wants 6.9-inch iPhone screenshots†, and Google at least two
phone screenshots†.

## 6. Questions the stores ask

**Privacy.** Apple calls this App Privacy, Google calls it Data safety. Everything is linked to the
person, used only to run the app, and never used for tracking or ads.

| Data | Apple | Google |
|---|---|---|
| Email | Contact Info → Email Address | Personal info → Email address |
| First name; last name and nickname if added | Contact Info → Name | Personal info → Name |
| Account id | Identifiers → User ID | Personal info → User IDs |
| Challenges, stakes, check-ins, notes, reactions | User Content → Other | App activity → Other user-generated content |
| Push token, if notifications are on | Identifiers → Device ID | Device or other IDs |

- Encrypted in transit: yes. Can people ask for deletion: yes, in the app and on the web.
- Google "shared" data: the services in the privacy policy act as processors. Challenges are shown to
  whoever holds the invite link, which the user chooses to send.

**Age rating.** Answer yes to user-generated content and people interacting, and no to gambling,
violence, sexual content and unrestricted web access. Stakes are typed text, with no money involved.
Set the audience to 13 and over, matching the terms.

**Export compliance.** Already answered in the app config: standard HTTPS only.

**Apple guidelines reviewers will check**

| Rule | Where it's met |
|---|---|
| 1.2 User content | Wording filter in the database, report and block beside every note and challenge, terms accepted at sign-up, contact on `/support` |
| 4.2 Minimum functionality | Native screens, offline check-ins, local reminders, push, haptics |
| 4.8 Login services | No third-party sign-in, so Sign in with Apple isn't required |
| 5.1.1(v) Account deletion | Account → Delete account |

**You promise to review reports within 24 hours.** They land in the `reports` table. Someone has to
look at them:

```sql
select created_at, reason, details, snapshot, reported_user_id from public.reports where status = 'open';
```

**Notes for the reviewer.** Create two ordinary accounts on the live site first, one with a challenge
in progress and the other joined as its buddy. Give their passwords to Apple and Google in the review
form, never in this file.

> Habitual is a habit tracker where a friend can follow your challenge. Sign in with the first account
> to see a challenge in progress. Open Buddies with the second to see the friend's side, where you can
> cheer, leave a note, report or block. "Stakes" are written promises between friends. The app has no
> payments, purchases or gambling. Delete an account from Account → Delete account.

## 7. Check on real phones first

These can't be checked in a browser preview:

- [ ] Sign up, then open the confirmation email on the phone
- [ ] Sign in with an emailed link, and reset a password
- [ ] Close and reopen the app: still signed in
- [ ] Turn on a daily reminder a few minutes ahead, and see it arrive
- [ ] Check in, and see that day's reminder disappear
- [ ] Turn on cheers, have a friend react, and tap the notification
- [ ] Check in with airplane mode on, then reconnect
- [ ] Open an invite link from Messages with the app installed
- [ ] Largest text size, VoiceOver and TalkBack
- [ ] On an iPhone Duo or another folding phone: fold and unfold while typing a note
- [ ] Delete a test account

## 8. Submit

```bash
npx eas-cli@latest build --profile production --platform all
```

```bash
npx eas-cli@latest submit --profile production --platform all
```

- **Apple:** the build lands in TestFlight. Fill in the listing, then submit for review. From April
  2027 uploads must be built with the iOS 27 SDK†, so check the build's Xcode version then.
- **Google:** the first upload may have to be done by hand in Play Console†. New personal accounts
  must run a closed test with at least 12 testers for 14 days in a row before going public†, so start
  that early.

For later releases, raise `version` in `app.config.ts`. Build numbers go up on their own.

## Known limits

- **Days run on UTC**, as on the website. The app shows when the day ends on the phone's clock. Late at
  night in the Americas, or in the early morning in Asia, that can be a different date.
- An offline check-in must reach the server by 06:00 UTC the next day, or the app says it came too late.
- The blocked-wording list is a short English starter list in `private.blocked_terms`. Add to it as
  you learn what people write.
- iPhone only, no iPad layout. English only. An open iPhone Duo shows two columns, one on each side of
  the fold.
