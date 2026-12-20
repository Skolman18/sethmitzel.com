"""Run offline against 2021-25 nflfastR CSVs and nfl4th's precomputed RDS."""
from pathlib import Path
import json
import sys
import pandas as pd
import rdata

root = Path(sys.argv[1])
cols = """game_id play_id season_type home_team posteam total_home_score total_away_score
rush_attempt pass_attempt sack interception complete_pass play_type yards_gained field_goal_result
two_point_attempt down ydstogo yardline_100 game_seconds_remaining score_differential""".split()
data = pd.concat([pd.read_csv(root / f"{year}.gz", usecols=cols)
                  for year in range(2021, 2026)], ignore_index=True)
p = data[(data.season_type == "REG") & (data.two_point_attempt != 1)]
scores = p.groupby("game_id")[["total_home_score", "total_away_score"]].last()
assert len(scores) == 1359
n = len(scores)*2
margin = scores.total_home_score-scores.total_away_score
passes = p[(p.pass_attempt == 1) & (p.sack == 0)]
fg = p[p.play_type == "field_goal"]
metrics = dict(points=scores.sum().sum()/n, passing=passes.yards_gained.sum()/n,
               rushing=p.loc[p.rush_attempt == 1, "yards_gained"].sum()/n,
               sacks=p.sack.sum()/n, interceptions=p.interception.sum()/n,
               completions=passes.complete_pass.mean(), kicking=(fg.field_goal_result == "made").mean(),
               home=(margin.gt(0).sum()+margin.eq(0).sum()/2)/len(scores))
four = p[(p.down == 4) & (p.game_seconds_remaining > 300)]
reference = rdata.read_rds(root / "go.rds")
four = four.merge(reference, on=["game_id","play_id"],validate="one_to_one")
# Compare the simulator's go tendency against strong win-probability signals.
assert len(four)>10000
bins = []
for mask in [four.go_boost < -3, four.go_boost > 3]:
    sample = four[mask].dropna(subset=["ydstogo", "yardline_100"])
    assert len(sample) > 100
    bins.append(sample[["ydstogo","yardline_100"]].astype(int).values.tolist())
print(json.dumps(dict(metrics=metrics, fourth=bins)))
