# Community vote

The page at `/vote/` shows two conversions of one picture and asks which is better. The votes tune
the presets of the studio. A small pop-up in the studio invites people to vote; **Later** keeps it
away for a week.

## How it learns

- Every variant is a preset with a few settings changed. The values tried are in
  [`vote/space.js`](../../vote/space.js).
- A Bradley-Terry model ([`vote/model.js`](../../vote/model.js)) gives each *value* a strength, so
  one vote teaches about every variant that shares it.
- The next pair is picked by dueling Thompson sampling: promising and unknown variants are asked
  about more often.
- Some pairs are attention checks (one side is deliberately bad). Someone who prefers the bad one
  twice is no longer counted.

## The weekly cycle

The [Community vote](../../.github/workflows/vote.yml) workflow runs every Monday, when the engine
changes, and whenever you start it from the Actions tab.

1. A group with 150 new votes gets a **new generation**: the best variants stay, the others are
   replaced by changes of the winners and a few random ones. This is committed directly, because it
   only changes what is voted on.
2. The pictures are drawn again where needed. After an engine change that is all of them, so people
   always vote on what the studio draws today.
3. When people clearly prefer a setting (at least 100 votes, and the whole 95% interval above the
   current value), it opens a **pull request** that changes
   [`src/settings/tuned.json`](../../src/settings/tuned.json) and shows today's and the proposed
   conversion. Presets only change when you merge it.

It tunes settings and engine constants that already exist. It cannot fix a bug or invent a
technique. Constants from `tuning.ts` apply to every preset, not only the group that voted for them.

For pull requests to be opened, allow it once on GitHub: Settings → Actions → General → Workflow
permissions → "Allow GitHub Actions to create and approve pull requests".

`npm run vote:report` shows the current ranking of every setting at any time.

## What is stored

One line per vote in `votes.jsonl`: the date, a random number kept in the voter's browser, the
picture, the two variants and the choice. No name, no IP address. On the server the file is in
`/var/lib/pixelstudio-votes/`; copy it now and then as a backup.

## Protection

A vote is only accepted with a signed token the server issued, once, and each address can only send
so many requests a minute. This stops casual cheating, not a determined person, which is one more
reason changes are reviewed by hand.

## Add pictures

1. Put a picture you are allowed to publish (public domain or CC0 is simplest) in `vote/images/`.
2. Add it to [`vote/images.json`](../../vote/images.json) with its group, credit and source page.
3. Run `npm run vote:render` and commit `public/vote/` and `vote/pool.json`.

Votes keep the settings they compared, so they still count after the variants, pictures or values
change.

## Run it locally

```bash
npm run build
node deploy/server.js            # then open http://127.0.0.1:4180/vote/
npm run vote:report http://127.0.0.1:4180
```

`npm run dev` serves the page but not the votes.

## Install on the server

After the first push that includes voting, run the installer once more. It gives the service the one
folder it may write to; until then the site works and voting is off.

```bash
sudo bash /opt/pixelstudio/deploy/install.sh
```
