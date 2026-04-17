from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import json
import os
from algorithms.qaoa import solve_qaoa
from algorithms.vqe import solve_vqe
from algorithms.brute_force import solve_brute_force
from algorithms.greedy import solve_greedy
from algorithms.nearest_neighbor import solve_nearest_neighbor

# Determine static folder
static_folder = 'build' if os.path.exists('build') else None
app = Flask(__name__, static_folder=static_folder, static_url_path='')
CORS(app)

@app.route('/api/solve', methods=['POST'])
def solve():
    try:
        data = request.json
        problem_instance = data.get('problem_instance', [])
        problem_type = data.get('problem_type', 'tsp')
        num_travellers = int(data.get('num_travellers', 1))

        # Run quantum algorithms
        qaoa_result = solve_qaoa(problem_instance, problem_type, num_travellers)
        vqe_result = solve_vqe(problem_instance, problem_type, num_travellers)

        # Run classical algorithms
        brute_force_result = solve_brute_force(problem_instance, problem_type, num_travellers)
        greedy_result = solve_greedy(problem_instance, problem_type, num_travellers)
        nearest_neighbor_result = solve_nearest_neighbor(problem_instance, problem_type, num_travellers)

        response = {
            'quantum': {
                'qaoa': qaoa_result,
                'vqe': vqe_result
            },
            'classical': {
                'brute_force': brute_force_result,
                'greedy': greedy_result,
                'nearest_neighbor': nearest_neighbor_result
            },
            'meta': {
                'num_travellers': num_travellers,
                'num_cities': len(problem_instance),
                'problem_type': problem_type
            }
        }

        return jsonify(response)
    except Exception as e:
        import traceback
        return jsonify({'error': str(e), 'trace': traceback.format_exc()}), 400

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    if app.static_folder is None:
        return '''
        <html>
        <head><title>Setup Required</title></head>
        <body style="font-family: Arial; padding: 50px; background: #0a0a0f; color: #e5e7eb;">
            <h1 style="color: #6366f1;">⚡ Build the Frontend First!</h1>
            <p>The React frontend hasn't been built yet. Please run:</p>
            <pre style="background: #13131a; padding: 20px; border-radius: 8px; border: 1px solid #1f1f2e;">npm install
npm run build</pre>
            <p>Then restart the Flask server with:</p>
            <pre style="background: #13131a; padding: 20px; border-radius: 8px; border: 1px solid #1f1f2e;">python app.py</pre>
            <p style="margin-top: 30px; color: #9ca3af;">The API is running at <code>/api/solve</code></p>
        </body>
        </html>
        '''
    
    if path != "" and os.path.exists(app.static_folder + '/' + path):
        return send_from_directory(app.static_folder, path)
    else:
        return send_from_directory(app.static_folder, 'index.html')

if __name__ == '__main__':
    if app.static_folder is None:
        print('\n' + '='*60)
        print('⚠️  WARNING: React build folder not found!')
        print('='*60)
        print('Please build the frontend first:')
        print('  1. npm install')
        print('  2. npm run build')
        print('='*60 + '\n')
    
    app.run(debug=True, port=5000)
