import requests

# Test the root endpoint
response = requests.get("http://localhost:8000/")
print("Root endpoint:", response.status_code, response.json())

# Test the example API endpoint
response = requests.get("http://localhost:8000/api/v1/items/")
print("\nItems endpoint:", response.status_code, response.json())
