# Plan: Update Test Model from Gemma to Qwen-3

## Summary
Replace the current test model (google_gemma-3-1b-it-Q4_K_M.gguf) with Qwen-3 (Qwen3-1.7B-Q8_0.gguf) to align with bodhi-browser project.

## Model Details
| Property | Old (Gemma) | New (Qwen-3) |
|----------|-------------|--------------|
| Repository | bartowski/google_gemma-3-1b-it-GGUF | ggml-org/Qwen3-1.7B-GGUF |
| File | google_gemma-3-1b-it-Q4_K_M.gguf | Qwen3-1.7B-Q8_0.gguf |
| Revision | 116f76234503685a98f572982177b11d44ec8ff1 | daeb8e2d528a760970442092f6bf1e55c3b659eb |
| Quantization | Q4_K_M | Q8_0 |
| Size | ~1GB | ~1.8GB |

## Phase update-makefile: Update Makefile

**File:** `Makefile`

Change download-model target to use uv + hf CLI:
```makefile
download-model:
	@echo "==> Installing huggingface_hub CLI via uv..."
	@uv pip install -U pip
	@uv pip install -U "huggingface_hub[cli]"
	@echo "==> Downloading test model to test_hf_home/..."
	@mkdir -p test_hf_home
	@HF_HOME=$(PWD)/test_hf_home hf download --revision daeb8e2d528a760970442092f6bf1e55c3b659eb ggml-org/Qwen3-1.7B-GGUF Qwen3-1.7B-Q8_0.gguf
	@echo "==> Model downloaded successfully"
```

## Phase update-ci: Update CI Workflow

**File:** `.github/workflows/ci.yml`

1. Add uv setup step after Node.js setup (after line 45):
```yaml
      - name: Install uv
        uses: astral-sh/setup-uv@v7
```

2. Update cache key (line 90):
   - Old: `hf-cache-${{ runner.os }}-gemma3-1b-it`
   - New: `hf-cache-${{ runner.os }}-qwen3-1.7b-q8`

3. Update model download step (lines 94-100):
```yaml
      - name: Setup Python and download model
        if: steps.cache-hf.outputs.cache-hit != 'true'
        run: |
          uv pip install -U pip
          uv pip install -U "huggingface_hub[cli]"
          hf download --revision daeb8e2d528a760970442092f6bf1e55c3b659eb ggml-org/Qwen3-1.7B-GGUF Qwen3-1.7B-Q8_0.gguf
        env:
          HF_TOKEN: ${{ secrets.HF_TOKEN }}
```

## Phase update-docs: Update Documentation

**Files to update:**
1. `CLAUDE.md` (line 84) - Update model file name reference
2. `ai-docs/webui/QUICK_START.md` (line 14) - Update model file path
3. `e2e/README.md` (lines 14, 68) - Update model file name and cache key

## Phase update-test-comment: Update Test Comment

**File:** `e2e/markdown-rendering.spec.ts` (line 59)

Update comment to reference qwen-3 instead of gemma-3. Test remains skipped for now.

## Verification

1. Delete local `test_hf_home/` folder
2. Run `make download-model` - verify qwen-3 model downloads
3. Run `npm run e2e` - verify tests pass with new model
4. Check CI workflow passes (or run locally with act if available)

## Notes
- LaTeX test remains skipped - evaluate manually after migration
- Old gemma cache in CI will be orphaned but harmless (different key)
- Using uv everywhere (local + CI) for consistency
