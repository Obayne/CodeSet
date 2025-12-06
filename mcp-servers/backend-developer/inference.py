import sys
import os
from transformers import pipeline

model_path = r"..\..\AI Local\Backend_Developer_CodeLlama-13b-hf"

def load_model():
    return pipeline("text-generation", model=model_path, device_map="auto")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python inference.py <prompt>")
        sys.exit(1)
    prompt = sys.argv[1]
    generator = load_model()
    output = generator(prompt, max_length=512, num_return_sequences=1)
    print(output[0]['generated_text'])
