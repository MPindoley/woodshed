# Guitar and music-practice retention, motivation, and app design patterns that help or hurt

Scope note: sources were gathered in one research pass (Dec 2026). Where a finding comes from a search-result abstract or summary and the full text was not opened, it is marked "(abstract/summary only)". Company blog figures are self-reported and not independently audited.

## Q1. What does Fender's and other industry research say about how many new guitarists quit, when, and why? Where does "90% quit in the first year" come from?

### Takeaway
"90% quit within a year" is an executive claim by Fender CEO Andy Mooney based on Fender's internal customer data (first cited around 2015, repeated through 2019), with no published methodology; Fender's own framing is that most quit within the first year "if not the first 90 days." Fender's one published survey (2018, n=500) gives the reasons: time ("nearly half") and slow progress (33%).

### Cited Findings
- Origin and wording: Fender's Oct 16, 2018 press release states that in 2015, over 90% of first-time players abandoned the guitar within 12 months, "if not the first 90 days," and that the ~10% who stayed "tended to commit to the instrument for life." — [Fender / PR Newswire, 2018](https://prnewswire.com/news-releases/guitar-isnt-dead-research-shows-learning-to-play-helps-us-live-better-lives-300731477.html)
- The widely shared 2019 version comes from Mooney's interview with MusicRadar, relayed by Guitar World (Nov 11, 2019): 90% of beginners stop within 12 months; "a million new entrants in English speaking countries alone every year; only 100,000 of them commit." — [Guitar World, 2019](https://guitarworld.com/news/90-percent-of-new-guitarists-abandon-the-instrument-within-a-year-according-to-fender); [MusicRadar](https://musicradar.com/news/90-of-beginner-guitar-players-give-up-within-a-year-says-fender)
- Business context: 45% of the guitars Fender sells in a year go to new players; committed players have a lifetime value of about $10,000 (five to seven guitars, multiple amps); cutting abandonment by 10% would add ~100,000 players. Mooney: "we don't have a problem attracting new entrants... We have a member retention issue." — [Guitar World, 2019](https://guitarworld.com/news/90-percent-of-new-guitarists-abandon-the-instrument-within-a-year-according-to-fender); [MusicRadar](https://musicradar.com/news/90-of-beginner-guitar-players-give-up-within-a-year-says-fender)
- The statistic was the stated business rationale for Fender's move into digital learning (Fender Play, launched ~2017; earlier digital push from 2015). — [TechCrunch, 2015](https://techcrunch.com/2015/09/10/software-is-eating-rocknroll/); [Fortune, 2017](https://fortune.com/2017/07/06/guitar-legend-fender-is-getting-into-the-online-learning-business/)
- Methodology caveat: no published methodology or independent verification; community members have questioned who was counted (Fender's own buyers). — [JustinGuitar community thread](https://community.justinguitar.com/t/interesting-perspectives-from-the-ceo-of-fender/179132)
- Fender's published 2018 survey (with Egg Strategy; 500 aspiring and beginning players, US and UK, Spring/Summer 2018): "nearly half" of beginners quit due to time constraints (no exact percentage given); 33% said they were "not growing skills fast enough"; the release names lack of free time and the long process of acquiring skills as the primary barriers. — [Fender / PR Newswire, 2018](https://prnewswire.com/news-releases/guitar-isnt-dead-research-shows-learning-to-play-helps-us-live-better-lives-300731477.html)
- Same release: women are 50% of beginner and aspirational players. — [Fender / PR Newswire, 2018](https://prnewswire.com/news-releases/guitar-isnt-dead-research-shows-learning-to-play-helps-us-live-better-lives-300731477.html); [Rolling Stone](https://www.rollingstone.com/pro/news/fender-study-finds-half-of-new-guitarists-are-women-738025/)
- Fender later ran a separate post-pandemic "New Guitar Player Landscape Analysis" (YouGov, ~10,000 people; "16 million Americans learned to play guitar in the last two years"); it should not be conflated with the 90% figure. — [Fender newsroom](https://www.fender.com/newsroom/272096-16-million-americans-learned-to-play-guitar-in-the-last-two-years-why-and-who-are-they/); [Guitar World](https://www.guitarworld.com/news/fenders-new-guitar-player-landscape-analysis) (summary only)

### Inferences
- The "when" that matters most is the first ~90 days; the "why" in Fender's only published data is time scarcity and a gap between expected and felt progress. Both are things an app can act on (short sessions, visible progress).
- The 90% figure describes first-time buyers (mostly beginners). It is weak evidence about an intermediate player, whose risk is more likely plateaus and lack of direction than finger pain or the first-chords wall.
- Treat 90% as an industry anecdote, not a research finding; the report should label it that way.

### Gaps
- No published breakdown of quit timing (month by month) or methodology for the 90% figure was found.
- No Fender data was found on quit reasons such as finger pain, boredom, or plateaus specifically; the 2018 release quantifies only time and slow progress.
- The Fortune 2022 article on pandemic-era players ([Fortune](https://fortune.com/2022/10/21/guitar-industry-fender-ceo-credits-diversity-players-pandemic-revival/)) was not opened; it may contain updated retention claims.

## Q2. What motivates adult and returning learners, and what makes them stop?

### Takeaway
Adult learners mostly start for self-improvement and to play songs they like, often alone at home; they stop mainly because practice does not fit adult life and because progress feels too slow. Self-determination research (autonomy, competence, relatedness) predicts continuing versus quitting, though most of that evidence comes from younger students.

### Cited Findings
- 72% start guitar to gain a life skill or for self-betterment; 61% want to learn songs to play alone or socially; 46% want to make music with others; 42% see guitar as part of their identity. — [Fender / PR Newswire, 2018](https://prnewswire.com/news-releases/guitar-isnt-dead-research-shows-learning-to-play-helps-us-live-better-lives-300731477.html)
- Many players want to play quietly at home rather than become virtuosos (Mooney). 50% of UK respondents prefer "playing privately" (18 points more than US players). — [Guitar World, 2019](https://guitarworld.com/news/90-percent-of-new-guitarists-abandon-the-instrument-within-a-year-according-to-fender); [Fender / PR Newswire, 2018](https://prnewswire.com/news-releases/guitar-isnt-dead-research-shows-learning-to-play-helps-us-live-better-lives-300731477.html)
- Beginners ranked online video tutorials as the "most-effective resource to learn guitar," above private lessons. — [Fender / PR Newswire, 2018](https://prnewswire.com/news-releases/guitar-isnt-dead-research-shows-learning-to-play-helps-us-live-better-lives-300731477.html)
- Adults' decisions to stay or drop out of amateur music depend on musical satisfaction, confidence, social acceptance, personal determination, and life circumstances (interview study, 18 current and former amateur ensemble members). — [Pitts & Robinson, British Journal of Music Education, 2016](https://eprints.whiterose.ac.uk/101249) (abstract/summary only)
- Kruse (2009, New Horizons adult bands, cited in Pitts & Robinson): regular, regimented practice sessions were "a regrettable, incompatible match with their adult lifestyles." Kokotsaki & Hallam (2011, cited there): being overburdened with music-making is linked to lower perceived ability and withdrawal. — [Pitts & Robinson, 2016](https://eprints.whiterose.ac.uk/id/eprint/101249/1/-BME-S0265051716000152a.pdf) (summary only)
- Adults ceasing or continuing participation is the explicit subject of a qualitative study. — [Pitts, Robinson & Goh, International Journal of Community Music, 2015](https://eprints.whiterose.ac.uk/92600/3/Not%20playing%20anymore.pdf) (not opened)
- Ceasing music learning is linked to unmet psychological needs (autonomy, competence, relatedness) under self-determination theory; sample is mainly young learners. — [Evans, McPherson & Davidson, Psychology of Music, 2012/2013](https://selfdeterminationtheory.org/wp-content/uploads/2021/06/2013_EvansMcPhersonDavidson_Roleof.pdf) (abstract/summary only)
- In 140 Austrian music-school students, basic psychological need satisfaction, mediated by motivation, predicted dropout tendencies. — [Wieser et al., Frontiers in Psychology, 2024](https://frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2024.1378843/pdf) (abstract/summary only)

### Inferences
- For an adult intermediate player the levers are: fit practice into small pockets of time (counter "regimented practice clashes with adult life"), make competence gains visible (counter "not growing skills fast enough"), keep it autonomous (he chooses what to work on), and connect drills to music he wants to play (61% cite songs).
- Playing privately at home is a normal, common goal; an app need not push social or performance features to be motivating.

### Gaps
- No quantitative data was found on finger pain, boredom, or plateaus as quit reasons for adults; these are commonly asserted in blogs but not sourced in this pass.
- No study specific to returning (lapsed) adult guitarists was found.
- Most self-determination music studies sample children and teens; adult-specific quantitative evidence is thin.

## Q3. What does research say about effective practice (deliberate practice, interleaving, spacing, short sessions, goals, self-recording, feedback), and what applies to guitar?

### Takeaway
How you practice matters more than how long: practice quantity explains a minority of the variance in music performance, while targeted error correction on hard spots predicts retention. Distributed practice, rest breaks and sleep consolidate motor skills in musicians; interleaving helps long-term retention but feels worse in the moment. Almost none of this research uses guitarists; it is mostly piano, clarinet and other instruments.

### Cited Findings
- Deliberate practice explained 21% of variance in music performance (26% games, 18% sports, 4% education, <1% professions): "practice matters, but less than has been argued." — [Macnamara, Hambrick & Oswald, Psychological Science, 2014](https://pubmed.ncbi.nlm.nih.gov/24986855/)
- Music-specific meta-analysis (13 studies, N=788): corrected correlation between deliberate practice and musical achievement rc = 0.61; the authors caution against reading this as a fixed share of variance. — [Platz et al., Frontiers in Psychology, 2014](https://dx.doi.org/10.3389/fpsyg.2014.00751)
- The two camps dispute how to measure deliberate practice and report variance; a later reanalysis excluding some effect sizes found practice duration explained 29% to 61% after attenuation correction. — [Hambrick et al., "Facing facts about deliberate practice," 2014](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4101876/); [PMC6824411](https://pmc.ncbi.nlm.nih.gov/articles/PMC6824411) (summary only)
- "It's not how much; it's how": 17 advanced pianists learning a 3-bar Shostakovich passage; practice time and number of repetitions did not predict next-day performance; the best practicers pinpointed the hard spot, played it with few inaccuracies and corrected errors immediately. Correlational, small sample. — [Duke, Simmons & Cash, JRME 56(4), 2009](https://www.structural-learning.com/research-briefings/practise-the-hard-bit) (summary); [UT Center for Music Learning](https://cml.music.utexas.edu/research/skill-learning-and-procedural-memory)
- Musicians' motor skills consolidate offline: studies on sleep and keyboard melody performance (Simmons & Duke 2006), distributed practice and consolidation (Simmons 2011, JRME 59), early versus late rest breaks (Cash 2009, JRME 57; Duke et al. 2009), and early break intervals (Simmons et al. 2019, Psychology of Music 47). — [UT Center for Music Learning research list](https://cml.music.utexas.edu/research/skill-learning-and-procedural-memory) (titles and citations only; results not opened)
- Interleaved versus blocked practice in advanced clarinetists: interleaving improved goal setting, focus and mistake identification, and showed a retention benefit, though ratings varied across raters. Earlier music work is mixed: contextual interference found for woodwind but not brass players (Stambaugh 2011), and no schedule effect on technical accuracy for 7th-grade clarinet and sax players. Only two interleaving-and-music studies existed before it. — [Carter & Grahn, Frontiers in Psychology, 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4989027)
- Variable practice in pianists' fast goal-directed movements was tested in a pilot study. — [Frontiers in Human Neuroscience, 2014](https://doi.org/10.3389%2Ffnhum.2014.00598) (title only)
- Expert commentary (Daniel Levitin, in a manufacturer press release, not peer-reviewed): practice favorite songs 5 minutes a day at the same time each day rather than two hours in one sitting. — [Fender / PR Newswire, 2018](https://prnewswire.com/news-releases/guitar-isnt-dead-research-shows-learning-to-play-helps-us-live-better-lives-300731477.html)
- Self-regulated learning research in music groups goal setting, strategy choice, self-monitoring and self-recording together; tools studied include practice diaries and self-regulation worksheets, mostly in dissertations and pilot studies. — [Search summary of music SRL studies, e.g. RCM thesis (Taylor, 2020)](https://researchonline.rcm.ac.uk/id/eprint/1811/1/Katharine%20Taylor%20-%20Final%20Thesis%2C%20December%202020.pdf); [Univ. of Melbourne repository](https://minerva-access.unimelb.edu.au/server/api/core/bitstreams/4cbbb368-6cd1-56d1-9b03-a9bed4bd8ecc/content) (not opened)

### Inferences
- Minutes practiced is a weak progress metric. Better signals for a guitar app: clean reps at a tempo, errors on the hard spot, tempo reached with accuracy, recall a day later.
- Short, frequent sessions with breaks are supported both by the time-scarcity quit data (Q1/Q2) and by the consolidation research; a "next day check" (recall what was drilled yesterday) uses overnight consolidation directly.
- Interleaved drills (mixing keys, inversions, string sets) are likely better for retention, but the app should say upfront that mixed drills feel harder and that the payoff shows later, so the player does not read the dip as failure.
- Immediate, specific error feedback on the hard bit (Duke 2009) is the strongest single practice-quality finding for app design.

### Gaps
- No guitar-specific experimental studies on spacing, interleaving or practice strategies were found in this pass.
- Spaced-repetition (flashcard-style review scheduling) evidence for musical knowledge such as fretboard notes or intervals was not researched; general cognitive-science sources (e.g. Cepeda et al. 2006) were not verified here.
- Effect sizes for self-recording and goal setting in music were not found; one thesis reportedly states goal-directed practice beats non-goal-directed practice, but the source could not be pinned to a specific URL in the search results.

## Q4. Gamification in learning apps (streaks, points, leaderboards, badges): when does it help, when does it backfire?

### Takeaway
Gamification has small-to-medium positive effects on learning on average, with the strongest evidence for cognitive outcomes and weaker, less stable evidence for motivation and behavior. Streaks do drive return visits, but broken streaks measurably push people away from the behavior, especially when the user blames themselves; repair and flexibility soften that. Expected, tangible rewards undermine intrinsic motivation; informational feedback supports it.

### Cited Findings
- Meta-analysis: gamification's effect on cognitive learning outcomes was stable in high-rigor studies, while effects on motivational and behavioral outcomes were less stable. — [Sailer & Homner, Educational Psychology Review, 2020](https://link.springer.com/article/10.1007/s10648-019-09498-w) (abstract only)
- Meta-analysis: small but significant effect of gamification on intrinsic motivation (Hedges' g = 0.257). — [ETR&D, 2023](https://link.springer.com/article/10.1007/s11423-023-10337-7) (abstract/summary only)
- A 2026 meta-analysis describes the overall evidence as mixed and inconclusive, with some studies finding no significant effects. — [SAGE Open, 2026](https://journals.sagepub.com/doi/10.1177/21582440261421375) (summary only)
- Rewards and intrinsic motivation (128 experiments): tangible rewards and expected rewards significantly undermined free-choice intrinsic motivation (d around −0.36 to −0.40); verbal rewards such as positive feedback enhanced free-choice behavior (d = 0.33) and self-reported interest (d = 0.31); tangible rewards were more harmful for children than college students. Foundational (1999). — [Deci, Koestner & Ryan, Psychological Bulletin, 1999](https://pubmed.ncbi.nlm.nih.gov/10589297/)
- Counterpoint: Cameron and Pierce's reanalysis found negative effects mainly on high-interest tasks, when rewards are tangible, expected and loosely tied to performance level. — [Cameron & Pierce, via search summary](https://link.springer.com/doi/10.1007/BF03392017) (summary only)
- Broken streaks (7 studies): intact streaks highlighted in behavior logs increase later engagement versus broken streaks; people treat keeping a streak as a goal in itself; the drop is amplified when people blame themselves for the break and attenuated when they can "repair" it. In one experiment about 66% chose the streaked exercise again with an intact streak versus about 58% after a break. Authors suggest apps not focus on broken streaks. — [Silverman & Barasch, Journal of Consumer Research 49(6), 2023](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions); [Psychology Today summary](https://www.psychologytoday.com/us/blog/ulterior-motives/202306/how-broken-streaks-sap-motivation); [Univ. of Delaware](https://udel.edu/udaily/2024/march/power-of-streaks-motivation-jackie-silverman)
- Duolingo (company blog, Jan 2022): learners who reach a 7-day streak are 3.6x more likely to complete their course (correlational); a streak milestone animation raised the chance a new learner was still active 7 days later by +1.7%; allowing two Streak Freezes raised daily active learners by +0.38%. The post itself names loss aversion and notes a broken streak can feel "quite demotivating" and that fear of losing a streak can stop learners from starting one. — [Duolingo blog, "How the Duolingo streak builds habit"](https://blog.duolingo.com/how-duolingo-streak-builds-habit/)
- Duolingo: separating the daily goal from the streak raised Day-14 retention by 3.3% (relative) and daily active learners by 1%. — [Duolingo blog, "Improving the streak"](https://blog.duolingo.com/improving-the-streak) (summary only)
- Duolingo "Streak Wager": statistically significant Day-1, Day-7 and Day-14 retention gains, largest +14% at Day 7. — [Duolingo engineering blog](https://making.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals) (summary only)
- Habit formation (96 participants, one daily behavior for 84 days): automaticity peaked on average at 66 days (range 18 to a predicted 254); missing one opportunity did not significantly affect habit formation, but very inconsistent people did not form habits. Foundational (2010). — [Lally et al., European Journal of Social Psychology, 2010, via UCL](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit); [BPS Research Digest](https://bps.org.uk/research-digest/how-form-habit)

### Inferences
- Streak harm comes from the break, not the count. A no-guilt design can keep the benefit (seeing consistency) and drop the harm: show positive, forgiving consistency ("practiced 5 of the last 7 days", a calendar of played days) and never highlight a break, a lost count, or a reset to zero. Lally's "one missed day doesn't matter" is a research basis for this.
- Duolingo's measured lifts from streak features are small (fractions of a percent to a few percent, relative) and come from a company optimizing daily active users; the 3.6x figure is correlational. They support "consistency cues help a little," not "streaks are essential."
- Points, badges and other expected rewards risk crowding out intrinsic motivation for an already-motivated adult hobbyist; informational feedback ("your C-shape triads are now clean at 80 bpm") fits the positive verbal-feedback finding and the competence need.
- Leaderboards need other players and are irrelevant to a single-user app.

### Gaps
- No peer-reviewed study was found on streak anxiety or guilt specifically; the evidence is the broken-streak engagement drop and Duolingo's own loss-aversion wording.
- Hanus & Fox (2015), often cited for gamification lowering intrinsic motivation over a semester, was not verified in this pass.
- No research was found on gamification in music-practice apps specifically.

## Q5. Retention benchmarks for music and education apps

### Takeaway
Education apps keep roughly 15% to 28% of users on day 1 and only about 2% to 8% by day 30, depending on source and method; music apps sit around 3.5%. Retention is low across the category, and the main churn cause cited is never forming a habit.

### Cited Findings
- Education apps (2024 data): Day-1 27.5%, Day-7 17.76%, Day-30 8.02%; cross-category average Day-1 28.29%, Day-7 17.86%, Day-30 7.88%. — [OneSignal mobile app benchmarks 2024](https://onesignal.com/mobile-app-benchmarks-2024)
- Education apps: Day-30 retention about 2%, one of the lowest sectors. — [Business of Apps, education app benchmarks](https://www.businessofapps.com/?p=98187) (summary only)
- Education apps: Day-1 about 14% to 15%, Day-30 about 2% to 3% (some reports 2.1%). — [Passion.io benchmark summary, 2025](https://passion.io/blog/mobile-app-retention-benchmarks-for-creators-course-coaching-apps) (secondary aggregator)
- Music apps: retention declined to 3.5% in 2024 (iOS above Google Play); the exact day-N definition was not confirmed. — [Business of Apps, music app benchmarks 2025](https://www.businessofapps.com/data/music-app-benchmarks) (summary only)
- Across apps, Day-1 and Day-3 retention fell year over year in 2024 (−4% and −2%), while Day-14 and Day-30 stayed stable. — [AppsFlyer 2025 retention report](https://appsflyer.com/?p=453529) (summary only)
- Subscription apps: at high-retention apps 57.9% of monthly subscribers renew the first time versus 30.2% at low-retention apps; RevenueCat says most users churn because they never build a habit with the app. — [RevenueCat AI app retention study](https://www.revenuecat.com/blog/growth/ai-app-retention-study); [RevenueCat churn guide](https://www.revenuecat.com/blog/growth/subscription-app-churn-reasons-how-to-fix)
- Music-learning company claims (unaudited): Simply Piano claims over 10 million downloads and one million weekly users; Yousician claims 20 million monthly users. A Substack claim that Simply Piano's retention is 2.5x the edtech average cites no source. — [Built In](https://builtin.com/articles/are-apps-real-alternative-music-lessons); [Divinations Substack](https://divinations.substack.com/p/simply-pianos-silent-symphony)
- Low-star reviews of music-learning apps cite pitch detection failing, auto-renewal and cancellation trouble (roundup is partly sponsored). — [Unstar review roundup, 2026](https://unstar.app/th/blog/yousician-simply-piano-flowkey-fender-play-music-learning-apps-ranked-2026)

### Inferences
- Benchmarks vary 4x between sources because of different day-N definitions; cite a range, not a single number.
- Reliability problems (bad pitch detection) are a cited churn driver in music apps; for any mic-based checking, a false "wrong" is likely more harmful than no check at all.
- For a single-user app these numbers are context only; the actionable lesson is that habit formation, not features, decides retention.

### Gaps
- No public, reliable retention or churn data for Yousician, Simply Piano, Fender Play or other music-learning apps was found; panel data (Sensor Tower, Apptopia) is paywalled.
- No day-1/day-30 benchmark specific to music-learning (as opposed to music streaming or creation) apps was found.

## Q6. Which practice-structure features (plans, timers, routines, logs, progress charts, "what to practice today") do players and teachers say help most?

### Takeaway
No survey ranking these features by players or teachers was found. The indirect evidence points to: short, fixed-time daily sessions, goal-directed practice with self-monitoring (diaries, recording), and feedback on quality rather than minutes.

### Cited Findings
- Expert advice in Fender's research release: a short daily session (5 minutes) at the same time each day, built around favorite songs. — [Fender / PR Newswire, 2018](https://prnewswire.com/news-releases/guitar-isnt-dead-research-shows-learning-to-play-helps-us-live-better-lives-300731477.html)
- Peer support kept at least one learner going ("has really provided me with the support I need to stick with it," about Fender Play's Facebook community; anecdote). — [Fender / PR Newswire, 2018](https://prnewswire.com/news-releases/guitar-isnt-dead-research-shows-learning-to-play-helps-us-live-better-lives-300731477.html)
- Music self-regulated-learning studies test practice diaries and self-regulation worksheets, and describe a cycle of setting process goals, recording the performance, and reflecting on it; in one young-student study, the teacher-directed-routine group set goals more often, and repetition and tempo changes were the most common strategies overall. Evidence is mostly dissertations and pilot studies. — [RCM thesis (Taylor, 2020)](https://researchonline.rcm.ac.uk/id/eprint/1811/1/Katharine%20Taylor%20-%20Final%20Thesis%2C%20December%202020.pdf); [Univ. of Georgia DMA (Hooper, 2015)](https://openscholar.uga.edu/record/9008/files/hooper_terrell_b_201505_dma.pdf); [Boston University repository](https://open.bu.edu/server/api/core/bitstreams/f08a0e0b-053d-4cd8-b4c3-f4094471429d/content) (search summary only; not opened, individual attributions not verified)
- University practice guidance (UT Center for Music Learning) is built on its consolidation and practice-strategy research. — [UT CML, 10 tips for effective practice](https://cml.music.utexas.edu/online-resources/intelligent-music-practice/10-tips-for-effective-practice) (not opened)
- Duolingo found a measurable retention gain from separating the "daily goal" from the streak (Day-14 +3.3% relative), suggesting a small, clear daily target works better as its own element. — [Duolingo blog](https://blog.duolingo.com/improving-the-streak) (summary only)
- Same-time, same-cue repetition is how habits form; automaticity took a median 66 days with wide variation. — [UCL, Lally et al.](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit)

### Inferences
- A "what to practice today" plan that fits in 5 to 15 minutes addresses the top quit reason (time) and removes the decision of what to do, which matters for adults with little spare time.
- A log is most useful if it records quality (tempo reached cleanly, hard spots fixed) rather than minutes, and if it shows progress over weeks to answer "am I getting better?" (the 33% "not growing skills fast enough" reason).
- Optional self-recording with a before/after comparison is the cheapest way to make progress audible; it fits the self-regulation cycle (goal, record, reflect).
- A next-day recall check exploits overnight consolidation and doubles as honest progress evidence.

### Gaps
- No player or teacher survey ranking practice-app features (timers, plans, logs, charts) was found.
- No controlled study was found comparing app-guided practice plans against free practice for guitar.
- Teacher opinions (e.g. from guitar educators' published practice routines) were not researched in this pass.
