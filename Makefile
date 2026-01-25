.PHONY: download-model

download-model:
	@echo "==> Installing huggingface_hub CLI via uv..."
	@uv pip install --system -U pip
	@uv pip install --system -U "huggingface_hub[cli]"
	@echo "==> Downloading test model to test_hf_home/..."
	@mkdir -p test_hf_home
	@HF_HOME=$(PWD)/test_hf_home hf download --revision daeb8e2d528a760970442092f6bf1e55c3b659eb ggml-org/Qwen3-1.7B-GGUF Qwen3-1.7B-Q8_0.gguf
	@echo "==> Model downloaded successfully"
