# Optional NFL command helper

The site runs entirely locally by default. The Cloudflare Worker in this folder has a closed default configuration. It accepts requests from sethmitzel.com, validates the request shape, asks one configured model for structured events, and validates the response. The browser resolves temporary names to universe IDs and checks each result again before confirmation.

Use only a Cloudflare Workers Free account with no billing method. Keep it disabled if account status cannot be verified. Costs cannot be determined from an API key. There is no paid provider, retry loop or automatic failover.

1. For Gemini, use a dedicated Google AI Studio project with **no billing account**. Check that the configured Flash-Lite model is available on its free tier. From this directory use `wrangler secret put GEMINI_API_KEY` to set the secret directly on the worker. Keep secrets out of source control, the static site and browser storage.
2. Alternatively choose `PROVIDER = "workers-free"` on a Workers Free account, enable the commented AI binding and omit the Gemini key. Pick only one provider.
3. After verifying both accounts have no billing, set the Worker variable `FREE_ONLY` to `verified-no-billing`. Deploy with `wrangler deploy` from this directory. Set the public HTTPS Worker URL in `nfl-multiverse/helper.mjs` and publish the site. The endpoint value contains no credentials. To disable, clear the endpoint and set the Worker variable back to disabled.
4. A successful local parse never contacts the service. Ambiguous names are clarified locally. For an unrecognized eligible NFL sentence the user can choose to send it with only the sim date and a shortlist of public football names. Unknown vocabulary and personal-data patterns are excluded. Rate limits and errors leave the local parser and form available. Origin checks are a browser policy, not user authentication. A depleted free quota can temporarily disable the helper.

Run `node nfl-multiverse/phase5.test.mjs` from the repository root. The provider tests use fixtures and consume no quota.
