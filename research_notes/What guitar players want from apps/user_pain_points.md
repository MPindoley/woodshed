# What guitar players complain about and wish for in guitar apps

Method note for the report writer: Reddit could not be searched or fetched (the search tool refuses reddit.com, and The Fret Board and Metacritic returned 403). The voices below come from Trustpilot, the App Store, Steam, Hacker News comments (via the Algolia API), a Tildes forum thread, a 2026 review-mining article, and reviewer sites. Quotes are verbatim excerpts as returned by the fetch tool, which caps each quote at about 125 characters. Sources from 2023-2026 unless labelled "older".

## 1. What are the most frequent complaints in app-store reviews and forum threads?

### Takeaway
In reviews, money comes first: auto-renewals, trials that turn into a paid year, hard cancellation and refusals to refund. After that come wrong note detection, paywalls and upsell pop-ups, a plateau once you are past beginner level, and thin or vanishing song catalogs. Latency, audio-interface trouble, cluttered interfaces, offline use and lock-in come up, but much less often. I found no evidence at all for Bluetooth complaints.

### Ranked themes (my ranking, from how often each appears across the sources below)

| Rank | Theme | Confirmed? | Strength of evidence |
| ---- | ----- | ---------- | -------------------- |
| 1 | Subscription billing: auto-renewal without warning, trial turns into a paid year, hard to cancel, no refunds | Confirmed | Very strong: about 20 of 24 reviews on one Ultimate Guitar Trustpilot page; the top complaint among negative Yousician Trustpilot reviews; 24% (subscriptions) + 16% (free trials) of 1-3 star reviews across 5 apps |
| 2 | Wrong pitch or note detection (correct playing marked wrong) | Confirmed | Strong: 28% of 1-3 star reviews across 5 apps (the largest single theme there); Rocksmith+ press and user reviews; Simply Guitar; Yousician |
| 3 | Paywalls, features moved behind them, upsell pop-ups and ads | Confirmed | Strong: Ultimate Guitar (transpose and simplify locked, pop-ups, ads even for Pro users), GuitarTuna pop-ups, Yousician cutting a beginner off after the first lessons, Rocksmith+ locking every song behind a subscription |
| 4 | Plateau: content stops at early intermediate, or levels too fast or too slow | Confirmed | Moderate to strong: 17% of 1-3 star reviews; Fender Play and Yousician reviewers |
| 5 | Song catalog thin, recycled, or removed when licences lapse | Confirmed | Moderate to strong: 15% of 1-3 star reviews; 5 of 10 Steam Rocksmith+ reviews; Rocksmith 2014 delisting; 58 songs removed from Rocksmith+ in January 2026 |
| 6 | Gamification that teaches "following coloured dots" rather than music; theory missing | Confirmed (framed as "Guitar Hero", not as "childish") | Moderate: Hacker News and Tildes comments, Tom's Guide |
| 7 | No feedback on technique or form (the mic hears the result, not the hand) | Confirmed | Moderate: reviewers and teachers |
| 8 | Latency and audio setup (ASIO, cables, headphones) | Confirmed, mostly for Rocksmith+ | Weak to moderate: one Steam review in ten, a PlayStation review saying "Unplayable latency" |
| 9 | Confusing or cluttered UI | Confirmed, minor | Weak: a few mentions (Yousician, Rocksmith+) |
| 10 | Tab accuracy | Mixed | Weak and anecdotal: Songsterr is usually rated more accurate than Ultimate Guitar |
| 11 | Offline and data lock-in | Some support | Weak: "Live service only" (Rocksmith+), purchased songs lost, no API (older) |
| 12 | Rhythm feedback | Little direct evidence | Indirect only: players praise apps that do show timing |
| 13 | Bluetooth | Not found | None |

### Cited Findings
**Billing and subscriptions**
- A 2026 review-mining article pooled 1-3 star App Store and Google Play reviews of the five most-installed music-learning apps. The themes were pitch detection 28%, subscriptions 24%, plateau 17%, free trials 16% and thin library 15%. It gives no sample size, and it carries a paid placement for a competing app (Skoove), so treat the percentages as indicative only. — [Unstar, 2026](https://unstar.app/blog/yousician-simply-piano-flowkey-fender-play-music-learning-apps-ranked-2026)
- User quotes in that article: "Yousician auto-renewed an annual plan I forgot about."; "Fender Play kept billing after I stopped using it."; "Simply Guitar trial flipped to a paid year overnight." — [Unstar, 2026](https://unstar.app/blog/yousician-simply-piano-flowkey-fender-play-music-learning-apps-ranked-2026)
- On one page of Ultimate Guitar's Trustpilot reviews (May-Nov 2026), about 20 of 24 reviews were about billing. Examples: "There is no notification that auto-renew is going to occur. It just happens and I'm charged $59.99"; "Cancellation is made nearly impossible, auto renewal of subscription is happening no matter what."; "They charged my card 3 times"; "they bundled a lesson package into the subscription that was not clearly detailed". This is one page out of roughly 1,948 reviews, so it may not represent the whole listing. — [Trustpilot: Ultimate Guitar, p.4](https://ca.trustpilot.com/review/www.ultimate-guitar.com?page=4)
- Yousician's Trustpilot score is 3.9/5 from 1,323 reviews (80% 5-star, 9% 1-star). Billing dominates the negative reviews: "they still took €139.99 from my apple account even though I have confirmation" (Nov 2025); "6 days later, a charge for $148 annual subscription has appeared on my credit card." (Feb 2026); "1 minute after I closed my account they charged me full price for an year." (Aug 2026). — [Trustpilot: Yousician](https://www.trustpilot.com/review/yousician.com)
- An older App Store review of Yousician: "After two weeks it will automatically make me pay for a whole year subscription!", with a request for a weekly payment option. — [search summary of App Store reviews](https://apps.apple.com/gb/app/id959883039)

**Note detection**
- "Yousician fails me on notes I am clearly playing right." and "I played the chord perfectly, even a guitar teacher confirmed it, and Simply Guitar kept saying wrong." — [Unstar, 2026](https://unstar.app/blog/yousician-simply-piano-flowkey-fender-play-music-learning-apps-ranked-2026)
- Yousician Trustpilot, 2 stars, Apr 2025: "Good app, but the sound recognition is awful" — [Trustpilot: Yousician](https://www.trustpilot.com/review/yousician.com)
- NME's review of Rocksmith+ reported "significant technical errors with note detection on the app when playing with an amplified electric guitar". — [NME](https://www.nme.com/reviews/rocksmith-review-bloated-but-undeniably-useful-3304271)
- Steam, Rocksmith+, Jun 2024: "I had problems from day 1 with note detection." — [Steam reviews](https://steamcommunity.com/app/2834910/reviews/?browsefilter=toprated&l=english)
- Older (2019) Hacker News comment: "If the note recognition by the software isn't at least 95%, I feel like I'm wasting my time". The commenter said a 12-bar blues went undetected. — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- Ubisoft's own dev diary describes a deliberate trade-off between strict accuracy and play that feels good, and says vibrato detection was reworked after beta complaints (2022, older). — [Ubisoft dev diary](https://www.ubisoft.com/en-us/game/rocksmith/plus/news-updates/1Zcwvdcw0IwhBEYoCGCQtt/rocksmith-dev-diary-february-2022-audio-updates)

**Paywalls, pop-ups, ads**
- Ultimate Guitar App Store reviewers say features that used to be free were moved behind the paywall: "they've moved key functions—Simplify and Transpose—behind a paywall". Others describe the app as "filled with pop-ups urging me to upgrade". On Trustpilot: "even the Pro users that paid for their subscription are getting these ads". — [search summary of UG App Store and Trustpilot reviews](https://apps.apple.com/app/apple-store/id357828853)
- Trustpilot, Jul 2026: "You have become entirely clogged up with advertisement" — [Trustpilot: Ultimate Guitar, p.4](https://ca.trustpilot.com/review/www.ultimate-guitar.com?page=4)
- A SevenString.org thread titled "Ultimate Guitar is dead" says the app grew more annoying under new owners, and that songbooks took tabs down and locked them behind another paywall. — [SevenString.org](https://sevenstring.org/threads/ultimate-guitar-is-dead.368845/)
- Hacker News, 2023, on GuitarTuna: "all the popups trying to get you to subscribe to Yousician". — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- Steam, Rocksmith+: 7 of 10 visible top reviews complain about the subscription or paywall, e.g. "Wont let you play any songs unless you shell out 20 bucks per month." (Aug 2024). — [Steam reviews](https://steamcommunity.com/app/2834910/reviews/?browsefilter=toprated&l=english)

**Plateau and level pacing**
- "Fender Play has tons of beginner content and almost nothing that takes you past it." — [Unstar, 2026](https://unstar.app/blog/yousician-simply-piano-flowkey-fender-play-music-learning-apps-ranked-2026)
- GuitarChalk calls Fender Play "an especially bad choice for intermediate players, advanced guitar lessons, or those interested in learning about music theory". Guitar World says it targets "beginners and early intermediates". — [GuitarChalk](https://www.guitarchalk.com/fender-play-review/); [Guitar World](https://guitarworld.com/reviews/fender-play-review)
- A reviewer of Yousician says "the content is lacking for anyone past this skill level". — [Producer Hive](https://producerhive.com/buyer-guides/learn/yousician-review/)
- Too fast for a beginner (Fender Play): "progresses way too fast"; "cancelled on day 3 of my free trial, no way I'm paying $149 to be lost in what's being taught". This is a single anecdote. — [apptail.io](https://apptail.io/app/fender-play-songs-lessons-GMl/philippines)

**Song catalog gaps and removals**
- "Yousician recycles the same handful of songs across levels."; "Simply Guitar's song list is thin and skews to material I have no interest in." — [Unstar, 2026](https://unstar.app/blog/yousician-simply-piano-flowkey-fender-play-music-learning-apps-ranked-2026)
- Yousician Trustpilot, Apr 2026: "The song quality has dropped lately since late 2025." and "It doesn't allow to play the full song and is very frustrating." — [Trustpilot: Yousician](https://www.trustpilot.com/review/yousician.com)
- Steam, Rocksmith+, 5 of 10 top reviews: "Entire library from the original game including paid tracks completely locked out!" (Jun 2024); "Takes away everybody's favorite songs for monthly subscription." (Nov 2024). — [Steam reviews](https://steamcommunity.com/app/2834910/reviews/?browsefilter=toprated&l=english)
- Ubisoft delisted Rocksmith 2014 in October 2023 "due to the expiration of our music licensing deals". PC Gamer notes that Rocksmith+ cannot use Rocksmith 2014 tracks, "so any music you bought for that game is useless with the new one". — [Ubisoft](https://www.ubisoft.com/en-us/game/rocksmith/plus/news-updates/2aWHQHdEaMlORjQqmJwzmg/rocksmith-2014-leaving-stores); [PC Gamer](https://pcgamer.com/games/rhythm/rocksmith-2014-the-one-people-actually-like-is-back-on-steam-due-to-popular-demand)
- Ubisoft's January 2026 Rocksmith+ update listed "Removed Songs: 58" alongside the additions. — [search summary of Ubisoft update](https://www.ubisoft.com/ko-kr/game/rocksmith/plus/news-updates/6QLRU2tVz1xa2X2qFNS9b/rocksmith-dev-team-update-where-we-are-whats-next-and-where-we-stand)
- Tildes (Oct 2023) describes the Rocksmith+ catalog as "huge but shallow", and says Yousician's "song selection is poor". — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)

**Latency, audio setup, UI, offline**
- Steam, Rocksmith+, Jun 2024: "Terrible latency", "Terrible UI", "Live service only". Another: "Wait for RS+ to switch to ASIO to have working audio". — [Steam reviews](https://steamcommunity.com/app/2834910/reviews/?browsefilter=toprated&l=english)
- PlayStation Store review, Jan 2026: "Unplayable latency." — [search summary of PlayStation Store](https://store.playstation.com/en-nl/concept/234784)
- Steam's overall rating for Rocksmith+ is "Overwhelmingly Negative" (19% of 1,443 positive); recent reviews are Mixed (47% of 21). — [Steam store](https://store.steampowered.com/app/2834910/Rocksmith/)
- Tildes, 2023, on Yousician: "the user interface confuses me". — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- Yousician Trustpilot, Sep 2025: "The program was not compatible with the Chromebook". — [Trustpilot: Yousician](https://www.trustpilot.com/review/yousician.com)

**Tab accuracy**
- Bass forum users say both sites have tabs of "varying accuracy". Songsterr is more often called the more accurate; one user calls UG Pro's official tabs very accurate. Songsterr's AI tabs are "a starting point but not always accurate". All of this is anecdotal. — [BassBuzz forum](https://forum.bassbuzz.com/t/ultimate-guitar-versus-songsterr/64692); [Singular Sound blog](https://www.singularsound.com/blogs/news/songsterr-vs-ultimate-guitar-an-in-depth-comparison)
- Trustpilot, Aug 2026: "the desktop tabs still do not show any lyrics anymore." — [Trustpilot: Ultimate Guitar, p.4](https://ca.trustpilot.com/review/www.ultimate-guitar.com?page=4)

### Inferences
- The billing complaints are really about trust: people do not object to paying, they object to being charged without warning. One-time purchases, no account, or no billing at all removes the most common complaint outright.
- Detection complaints cluster on "correct playing marked wrong". A false negative feels worse than a missed error, because it punishes the player for playing correctly.
- Every catalog complaint goes back to licensing. Apps without licensed songs avoid removals entirely, but they need to earn "songs I want to play" some other way.

### Gaps
- Reddit (r/guitar, r/guitarlessons, r/WorshipGuitar) could not be accessed, so the frequency counts lean on Trustpilot and Steam, which skew toward billing-angry and gamer audiences.
- No sample sizes behind the Unstar percentages; no independent per-app counts.
- I found no Bluetooth complaints, and no direct complaints about missing rhythm feedback.
- The Metacritic Rocksmith+ user reviews returned 403. A search summary said 17 of 30 are negative, with several citing detection, but I could not verify this.

## 2. Why do people say they cancelled or stopped using a specific app?

### Takeaway
People stop for four reasons: they get cut off by a paywall right after getting hooked, they plateau once the beginner content runs out, they feel they are playing a game instead of learning music, or they lose interest. Billing anger usually comes after the fact (charged after they had stopped). It is rarely the reason they stopped.

### Cited Findings
- App Store, Yousician, 12/26/2024 (a Christmas-gift beginner): "The app told me I needed to subscribe to the premium version to continue." "It felt like the app gave me just enough to get started and excited, but then cut me off unless I signed up for premium." — [App Store: Yousician](https://apps.apple.com/us/app/959883039)
- Hacker News, 2023: one player quit Yousician because "I saw myself just doing a more complex "guitar hero" kind of thing and I don't want that". They wanted theory and understanding instead. — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- Tildes, 2023, a self-described "eternal beginner": "I've started all of these, and I've stuck with none of them." They tried Rocksmith, Rocksmith+, Yousician and JustinGuitar, and drift away when something else grabs their attention. — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- Fender Play trial cancelled on day 3 because the pace was too fast. — [apptail.io](https://apptail.io/app/fender-play-songs-lessons-GMl/philippines)
- Rocksmith+ players on Steam say they left when Rocksmith 2014 content moved into the subscription: "Removed RS14 from the store and added the RS14 content to RS+" (Jun 2024). — [Steam reviews](https://steamcommunity.com/app/2834910/reviews/?browsefilter=toprated&l=english)
- Older (2018) Hacker News comment from an adult learner: "it was hard to translate the game to playing independently". They also found it hard to review and fix mistakes. — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- Fender Play's Feedback Mode is in beta, and its help page says detailed scores "will NOT be saved" after an exercise. That gives a player no record of progress to keep them going. — [search summary of Fender Play support / Guitar World](https://guitarworld.com/reviews/fender-play-review)

### Inferences
- "Hooked then cut off" and "ran out of road" are the two moments where people decide to leave. One is at the start, the other at the beginner-to-intermediate step.
- Losing interest (the "eternal beginner") is not really the app's fault, but the players who stay credit structure and a sense of progress. See section 4.

### Gaps
- I found no survey of cancellation reasons with numbers. Every reason above comes from a handful of anecdotes.

## 3. What do players say they wish an app did that none does well?

### Takeaway
The recurring wishes are to learn music rather than the game (theory and understanding of the fretboard), to see timing errors, to keep going past beginner level, to practise exercises and not only songs, to play songs they actually like, and to make playing on your own transfer to life outside the app. Explicit wishes are rarer in the sources than complaints.

### Cited Findings
- Wants theory and understanding instead of "colored dots" (2023). — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- Beginner guitarist (Dec 2023): Yousician "motivates me to practice, especially at the beginner level", but lacks theory and does not replace playing real songs. — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- Players want timing shown visually. Praised in Synthesia (piano): "it marks where in the bar you hit the notes you can visually see where you're off" (Tildes, 2023). — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- Wants procedurally generated practice material tuned to set criteria, praised in Sight Reading Factory (Tildes, 2023). — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- Older (2020) comment: "I think there's room to improve over what both of them provide for practice / exercises." (about Rocksmith and Yousician). — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- Older (2019) wishes: dynamics exercises and Guitar Pro file support; gear tested with the software so detection works. — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- A reviewer wanted backing tracks: Fender Play's song library is "a missed opportunity", and licensed backing tracks "would have made it more engaging". — [search summary of Expert Reviews](https://www.expertreviews.co.uk/?p=1411868)
- Wants an API or export of practice data. An older (2021) comment says "Yousician doesn't have a supported API" and that its minutes-based tracking is weak. — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- Many small fretboard and theory trainers exist (Fretonomy, Guitar Theorist, a GitHub PWA that "picks what to practise based on what you are weakest at" and works offline). This suggests the big apps leave this need unmet. — [search summary of trainer apps](https://github.com/lucasvlad/guitar-app); [Fretonomy](https://www.fretonomy.com/)

### Inferences
- The gap that keeps coming up sits in the middle: understanding of theory and the fretboard, timing feedback, and generated exercises for players past the beginner track. The big apps are built around licensed songs and beginner funnels.
- Wanting things to transfer outside the app (playing without the screen) argues for drills that fade their hints.

### Gaps
- I could not reach Reddit threads such as "app for intermediate players" or "what app do you wish existed", which are the richest source of wishes. This section is thinner than it should be.

## 4. What do people praise most when an app works for them?

### Takeaway
People praise motivation (fun, streaks, the app listening and responding), a clear skill progression, JustinGuitar's structure, and Songsterr's tab accuracy. Rocksmith players credit real skill gains from playing songs. Players value apps most when they get them practising consistently.

### Cited Findings
- Yousician Trustpilot, Oct 2025: "I'm still keeping my streak alive in my second year"; Nov 2025: "Yousician is a great app to practice with consistency."; Jan 2025: "By far the best instrument learning tool on the market." — [Trustpilot: Yousician](https://www.trustpilot.com/review/yousician.com)
- App Store, Yousician, 2021 (older): "This system makes it fun and easy to learn, no matter what skill level you are." — [App Store: Yousician](https://apps.apple.com/us/app/959883039)
- Tildes, 2023, an experienced player: skills "never improved as much as they did when I started playing with Rocksmith", helped by community tracks. — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- Tildes, 2023: Rocksmith "make[s] practice fun with all sorts of minigames"; "Justin wants you to learn to play the guitar". — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- A forum commenter calls JustinGuitar's course "much better structured and thought out" than Rocksmith or Yousician. Many recommend JustinGuitar for theory and technique plus a game app for motivation. — [search summary, Tildes and other forums](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- PianoMarvel is praised because "the line doesn't progress to the next note until you play the correct one" (wait mode). — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- An adult beginner studied "exclusively with an app (Yousician) for the first 13 months" and reached barre chords, then added a weekly teacher (Apr 2026). — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- Rocksmith+'s sliding difficulty is praised as beginner-friendly. — [Producer Hive](https://producerhive.com/buyer-guides/learn/rocksmith-vs-yousician/)
- Trustpilot, Feb 2026, on Ultimate Guitar: "Love the way several (sometimes many) people have their versions published of a song." — [Trustpilot: Ultimate Guitar, p.4](https://ca.trustpilot.com/review/www.ultimate-guitar.com?page=4)

### Inferences
- Wait mode, adjustable difficulty and visible timing errors are the praised mechanics, and they do not depend on licensed songs.
- Streaks are praised by people who already practise every day. No evidence here suggests they bring lapsed players back.

### Gaps
- Yousician's 80% 5-star Trustpilot share may reflect solicited reviews. I could not verify this.

## 5. How do opinions differ by player type (beginner, returning, intermediate self-taught, gigging or worship)?

### Takeaway
Beginners complain about paywalls right after they get hooked, trials that auto-renew, pacing, and detection; they also praise the motivation most. Intermediate and experienced players complain that the content runs out, that the apps are "Guitar Hero" rather than musicianship, that theory is missing, and that the apps can at best teach "rudimentary basics". I found no first-hand complaints from worship or church players. Their need shows up as a market of chart, transpose and capo tools.

### Cited Findings
- **Beginner:** cut off by the paywall after the first lessons (App Store, 2024); Fender Play pace "way too fast"; detection fails on correct chords (Simply Guitar). — [App Store: Yousician](https://apps.apple.com/us/app/959883039); [apptail.io](https://apptail.io/app/fender-play-songs-lessons-GMl/philippines); [Unstar, 2026](https://unstar.app/blog/yousician-simply-piano-flowkey-fender-play-music-learning-apps-ranked-2026)
- **Beginner praise:** "It motivates me to practice, especially at the beginner level" (HN, 2023). — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- **Returning or "eternal beginner":** started every app, stuck with none (Tildes, 2023). — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- **Intermediate:** reviewers agree the big apps are weak here. Neither Fender Play nor Yousician "is ideal for intermediate and advanced players"; Yousician's value for intermediates is "mainly for song transcriptions". — [Equipboard](https://equipboard.com/posts/fender-play-vs-yousician); [American Songwriter](https://americansongwriter.com/yousician-review/)
- **Experienced (Tildes, 2023):** "I think, at best, an app might be able to give you some of the very rudimentary basics." Warns that poor technique can force you to "unlearn some things". — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- **Experienced, positive:** a player of many years credits Rocksmith with real improvement through community tracks of less popular songs. — [Tildes](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- **Older (2020) experienced:** "I'm not a fan of the Rocksmith presentation which relies on small position differences and colours". — [HN via Algolia](https://hn.algolia.com/api/v1/search?query=yousician&tags=comment&hitsPerPage=40)
- **Worship:** many tools exist for transposing charts and working out capo positions, which shows demand: Planning Center Music Stand transposes "to any key (or capo key)", WorshipTools Charts shows the resulting key for a capo, and Capoflip ranks capo placements by how many chords land on open shapes. — [Planning Center help](https://help.planningcenter.com/en/transpose-chord-charts.html); [WorshipTools Charts](https://www.worshiptools.com/charts); [search summary of App Store capo tools](https://apps.apple.com/us/app/-/id6763048660)

### Inferences
- The split is clear: beginners want help getting started and fair billing, while intermediates want depth (theory, the fretboard, generated exercises) that song-funnel apps do not offer.
- For worship players the real job is fast capo and key changes on Nashville or chord charts, not lessons.

### Gaps
- I found no first-hand complaints from worship or gigging players (r/WorshipGuitar was unreachable).
- Few sources state the reviewer's level, so the segmentation rests on a small number of self-described players.

## 6. What do guitar teachers say apps get wrong?

### Takeaway
Teachers and teacher-reviewers agree: microphone scoring hears the notes, not the hand. It cannot catch posture, tension or bad habits, and gamification can reward speed over technique. They see apps as a starting point or for motivation, best paired with a human teacher.

### Cited Findings
- A guitarist with "over 20 years of playing and teaching experience" says there is "no substitute for hands-on, in-person lessons", but calls apps a good starting point. — [American Songwriter](https://americansongwriter.com/yousician-review/)
- Producer Hive reports that the microphone can confirm a chord rang out but cannot detect a clamped thumb, a collapsed wrist or excess pressure: "It hears the result, not the technique". Yousician only tells you whether you played the right note. — [search summary of Producer Hive](https://producerhive.com/buyer-guides/learn/yousician-review/)
- A gamification drawback: it "can favor speed over proper technique"; a tutor can correct mistakes before they settle into habits. — [Preply](https://preply.com/en/blog/best-electric-guitar-learning-apps/)
- One reviewer suggests a few early sessions with a teacher to catch technique problems apps won't flag. — [Violet Recording](https://violetrecording.com/yousician-review/)
- Critics say Yousician's strumming section is "not effective in teaching you how to do it". — [search summary of forum comment](https://tildes.net/~hobbies/1ayr/app_based_guitar_or_piano_learning)
- Academic: an Aalborg thesis notes that little research shows whether game mechanics actually improve motivation and performance compared with other methods (older). — [Ty Clark, AAU thesis](https://projekter.aau.dk/projekter/files/52598096/Ty_Clark_Masters_Thesis.pdf)

### Inferences
- Since a microphone cannot judge technique, an honest app should say what it can check (pitch, timing) and leave technique to self-checks, video or a teacher.

### Gaps
- I found no dedicated teacher blog post or YouTube critique in text form. The teacher voices are reviewers with teaching experience, mostly on affiliate review sites.
