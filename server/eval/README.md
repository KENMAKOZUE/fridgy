# AI pipeline eval

```bash
npm run eval
npm run eval -- --only baseline,split
```

Uses `OPENAI_API_KEY` and `OPENAI_MODEL` from `.env` and makes real, paid requests.
The report is printed and saved to `eval/results/`.

## Photos

Put 10-15 fridge photos (jpg, png or webp) into `eval/photos/` and describe them in `eval/cases/photos.json`.
A nested array lists synonyms for one ingredient:

```json
[
  {
    "file": "fridge-01.jpg",
    "expected": ["egg", "milk", ["bell pepper", "sweet pepper"]]
  }
]
```

Write the expected ingredients by looking at the photo, not at the model output.

## Metrics

- `median s`, `worst s`: time of the whole request
- `ingredients s`: median time until ingredients are available
- `cost $/request`: from token usage and the price table in `run.mjs`
- `precision`, `recall`: recognised ingredients against `expected`
- `not in list`: recipe `used_ingredients` that are not in the expected list
- `baseline`: the previous settings (one call, `high`, 1024px, effort `low`, 16000 output tokens, no prompt cache)
- `cache-off`: new settings without the prompt cache breakpoint
- on `gpt-5`, `effort-none` runs as `minimal`
