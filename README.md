# Lilac Almanac

A planner for 2027, with one place for the whole year: habits, to-dos, moods, a journal, goals, a calendar, health, calories, books, a job hunt, money and a vision board.

It's a website that also installs as an app on an iPhone or a laptop. Your entries stay in sync between them, and they're locked so that only you can read them. It's free and has no ads.

![The planner on a laptop and an iPhone, filled with made-up entries](screenshots/planner.jpg)

**The website will be at https://lilac-almanac.web.app.** It isn't open yet. Until then, you can [run it on your computer](#on-your-computer).

## Use it

**On an iPhone**

1. Open the link in Safari and tap **Share**. It's in the browser's bar, or behind the button with three lines or three dots beside the address.
2. Choose **Add to Home Screen**, then **Add**. If it isn't in the list, tap **View More** first.
3. Open the new **Planner** icon and start there.

**On a laptop**

Open the link. For a window of its own, choose **File > Add to Dock** in Safari (macOS 14 or newer), or **Install** in Chrome's address bar.

**On both, in sync**

Create an account with an email address and a password, then sign in on the other device. A change on one device shows on the other within a second or two.

**Without an account**

Choose **Use it on this device only**. Nothing you write leaves the device. You can create an account later, and your entries come along.

The planner also opens without internet. Changes are sent when the connection is back.

## Who can read your entries

Only you.

```mermaid
flowchart LR
  A["Your laptop<br>locks and unlocks"] <-->|locked entries| B["Firebase, by Google<br>keeps them, can't open them"]
  B <-->|locked entries| C["Your iPhone<br>locks and unlocks"]
```

1. When you create an account, your device makes a random key. Everything you write, and every photo, is locked with it before it's sent.
2. Your password never leaves the device. The device turns it into two codes: one signs you in, the other opens the key.
3. A recovery code opens the key too, in case you forget the password.

**If you lose both** the password and the recovery code, and no device still has your planner, nobody can open your entries. A backup file is the way back: **Settings > Download a backup**.

**What the people who run the site can see:** your email address, which days and pages have entries, and how large they are. Whoever publishes a website like this one could also change it so that it reads what you type. That is true of every website that locks entries this way. The [privacy page](web/privacy.html) lists everything.

<details>
<summary>The lock and the sync in detail</summary>

- **Entries** are locked with AES-GCM and a random 256-bit key. The key itself is stored locked twice: once for the password, once for the recovery code.
- **The password** goes through PBKDF2-SHA-256 with 600,000 rounds. HKDF then splits the result into the sign-in code, which is all that Firebase Authentication gets, and the code that opens the key.
- **Each document** (a day, a month of to-dos, the bookshelf) is one locked entry with a time stamp from the server. A device keeps a full copy and only asks for what changed since the last time.
- **Changes merge field by field.** A mood from the phone and a glass of water from the laptop both stay. If the same field changed twice, the last one wins.
- **[firestore.rules](firestore.rules)** lets people reach their own entries only, after they've confirmed their email address. It also limits document names, sizes and the number of photos, so that one account can hold about a third of the free gigabyte at most.

</details>

## Run your own copy

### On your computer

You need [Node.js](https://nodejs.org) 22 or newer and Java 21 or newer.

```bash
git clone https://github.com/SakshiYeole/lilac-almanac.git
cd lilac-almanac
npm ci
npm start
```

Then open http://localhost:5050. The first start downloads Google's test database (about 140 MB). It runs on your computer, and its accounts and entries are gone when you stop it.

No emails are sent. The links that confirm an address or lead to a new password appear in the terminal instead. Open them there, then go back to the planner.

`npm test` runs every test in about a minute. It needs Google Chrome, which it opens out of sight with an empty profile. Stop `npm start` first, because both use the same ports.

### On the web, for free

1. In the [Firebase console](https://console.firebase.google.com), create a project. Leave Google Analytics off. No card is needed.
2. On the project's overview page, add a web app (the **Web** icon). Firebase asks for a site ID on the way. It becomes the address, `https://SITE-ID.web.app`, and can't be changed. Do this before step 3, or Firebase picks the ID.
3. Go to **Security > Authentication > Sign-in method** and add **Email/Password**. Switch on both **Email/Password** and **Email link (passwordless sign-in)**. The planner uses the second one for forgotten passwords: the link opens the planner itself, so the new password is never typed on a page by Google.
4. If you like, go to **Security > Authentication > Templates** and give **Email address verification** a sender name, for example `Planner`.
5. Go to **Databases & Storage > Firestore** and create a database in **production mode**. If you're asked for an edition, choose **Standard**. The privacy page says that entries are kept in Mumbai (`asia-south1`). If you choose another location, change that sentence in `web/privacy.html`. The location can't be changed later.
6. Create the file `web/contact.txt` with one line: your email address or a web address. The privacy page shows it to people with questions.
7. Publish. Do the last line again whenever you've changed something; installed apps update by themselves.

```bash
npx firebase login
npx firebase use --add
npx firebase deploy
```

If you create an account and the page answers "This copy of the planner has no accounts", the web app from step 2 is missing.

The free plan has [daily limits](https://firebase.google.com/pricing). By estimate they fit about 80 people a day. Links for a forgotten password are much scarcer: Firebase sends [5 a day](https://firebase.google.com/docs/auth/limits) for all accounts together. To stop new accounts, switch them off in **Security > Authentication > Settings**.

## Change the code

Plain HTML, CSS and JavaScript, without a framework or a build step. The planner covers 2027 only: the year is fixed in the code.

| File | What it does |
|---|---|
| `web/index.html`, `web/style.css` | The empty page that the scripts fill, and the look |
| `web/scenes.js` | Draws the scenes |
| `web/store.js` | Saving, dates and calculations |
| `web/ui.js` | Shared pieces: forms, icons, colours |
| `web/pages.js`, `web/app.js` | What each page shows, and what each tap does |
| `web/foods.js`, `web/calories.js` | The food list and the calories page |
| `web/lock.js` | Locks and unlocks entries |
| `web/host.js` | The only file that talks to Firebase |
| `web/start.js` | Start page, accounts, recovery code |
| `web/sw.js` | Keeps the site for use without internet |
| `web/privacy.html`, `web/privacy.js` | The privacy page |
| `web/vendor/` | Firebase's own files, copied from its npm package |
| `firestore.rules` | Who may read and change what in the database |
| `tests/web/` | The tests that `npm test` runs |
| `tools/foods/` | Works out the food numbers, with the [source of each one](tools/foods/SOURCES.md) |

Two tools help before publishing: `node tools/stamp.mjs` gives the site a new version number (`npx firebase deploy` runs it by itself), and `bash tools/public-check.sh` looks for keys, email addresses and other private details in every version of every file.

## Credits

- **Food numbers:** U.S. Department of Agriculture, Agricultural Research Service. [FoodData Central](https://fdc.nal.usda.gov/). They are estimates for typical portions.
- **Fonts:** [Besley](https://github.com/indestructible-type/Besley) and [National Park](https://github.com/benhoepner/National-Park), SIL Open Font License 1.1.
- **Sign-in and database:** [Firebase JavaScript SDK](https://github.com/firebase/firebase-js-sdk) by Google, Apache License 2.0.

The planner's own code is free to use under the [MIT licence](LICENSE).
