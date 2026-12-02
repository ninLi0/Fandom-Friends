# Matching

The signed-in [Match screen](reaction:Matching.Screen) shows
[unreviewed cards](former:Matching.Candidates) one at a time,
ordered by overlap with the viewer’s currently published bio.
Candidates must be someone else with a displayed bio and Open to New Friends enabled.

Each [exact canonical tag](view:Matching.ExactOverlap) earns three points, and
each [inferred shared series](view:Matching.SeriesOverlap) earns one point.
Series use the existing tag hierarchy and synonym rules. Each series counts
once and earns no bonus if its tag already matched exactly. The browser shows
the highest scores first. Equal scores, including zero, retain discovery order
(newest listing first, with a stable account tie-breaker). With no published
bio, all scores are zero.

```endpoints
Matching.Screen at /match/screen
Matching.Choose at /match/choose
```

[Interested and Pass](reaction:Matching.Choose) each record the viewer's first
choice and advance the screen. The reaction checks that
[the same card is still available](view:Matching.EligibleTarget) so sharing changes
or a reused handle cannot redirect a choice to a different card. The answer
confirms the write without exposing anyone else's choice.

[Matches](former:Matching.Matches) shows the other person's current public
card when both accounts chose Interested and the other person's card remains
open to new friends. Turning discovery off or hiding a card removes that card
from the screen while preserving the account pair's decisions.
