# Hanuman Stuti generation and review evidence

- `shloka-01.generated.json` through `shloka-04.generated.json`: unedited
  SDK-parsed drafts; source text is preserved exactly.
- `evaluation.json`: model/API settings, SDK source commit, final response status,
  request hashes, elapsed time and provider-reported usage for the four requests.
- `publication-edits.json`: every text-field change from those drafts to the verse
  pages, with before/after values and reasons. Page/navigation/source/media and
  generation metadata are assembled separately.
- `embeddings.json`: models, dimensions, input hashes, usage where reported and
  confirmation that existing collection payload files were preserved. Local HF
  baseline checks compare two unchanged reference vectors with the cached model.

Source fidelity, standard transliteration and structural checks do not establish
translation correctness. The pages received assistant editorial review; no
independent scholarly certification or broad model-quality claim is implied.
Only final parsed content and operational metadata are stored; credentials and
provider reasoning traces are excluded. Images and audio are not generated.
