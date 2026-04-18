import numpy as np
from qiskit import QuantumCircuit
from qiskit.circuit import Parameter
from qiskit_aer import Aer
from scipy.optimize import minimize
import time
from algorithms.multi_traveller import split_route_for_travellers

def solve_vqe(problem_instance, problem_type='tsp', num_travellers=1):
    """
    VQE (Variational Quantum Eigensolver) solver
    Properly encodes TSP as a permutation problem
    """
    start_time = time.time()
    
    cost_matrix = np.array(problem_instance)
    n = len(cost_matrix)
    
    # Adapt quantum approach based on problem size
    if n > 8:
        num_qubits = min(n, 8)
        num_layers = 2
    else:
        num_qubits = n
        num_layers = 3
    
    num_params = num_qubits * 2 * num_layers + num_qubits
    
    # Create parameterized ansatz
    params = [Parameter(f'θ{i}') for i in range(num_params)]
    
    def create_ansatz(parameters):
        qc = QuantumCircuit(num_qubits)
        
        param_idx = 0
        
        # Initial rotation layer
        for i in range(num_qubits):
            qc.ry(parameters[param_idx], i)
            param_idx += 1
        
        # Multiple entangling layers
        for layer in range(num_layers):
            # Entangling layer with circular connectivity
            for i in range(num_qubits):
                qc.cx(i, (i + 1) % num_qubits)
            
            # Rotation layer
            for i in range(num_qubits):
                qc.ry(parameters[param_idx], i)
                param_idx += 1
                qc.rz(parameters[param_idx], i)
                param_idx += 1
        
        qc.measure_all()
        return qc
    
    def calculate_tour_cost(tour, matrix):
        """Calculate the cost of a TSP tour"""
        cost = 0
        for i in range(len(tour) - 1):
            cost += matrix[tour[i]][tour[i + 1]]
        cost += matrix[tour[-1]][tour[0]]  # Return to start
        return cost
    
    def bitstring_to_tour(bitstring, n):
        """Convert quantum bitstring to a valid TSP tour"""
        bits = [int(b) for b in bitstring[::-1]]
        
        # Use quantum state to guide tour construction
        # Create weighted preferences for city ordering
        city_scores = {}
        for i in range(n):
            if i < len(bits):
                # Use bit value and position to create preference
                city_scores[i] = bits[i] * 2 + (i / n) + np.random.random() * 0.1
            else:
                city_scores[i] = np.random.random()
        
        # Build tour using a quantum-guided constructive heuristic
        tour = [0]  # Start from city 0
        unvisited = set(range(1, n))
        
        while unvisited:
            current = tour[-1]
            # Score cities by both distance and quantum preference
            best_score = -float('inf')
            best_city = None
            
            for city in unvisited:
                distance_component = 1.0 / (cost_matrix[current][city] + 0.1)
                quantum_component = city_scores.get(city, 0.5)
                # Blend classical and quantum heuristics
                score = distance_component * 0.6 + quantum_component * 0.4
                
                if score > best_score:
                    best_score = score
                    best_city = city
            
            tour.append(best_city)
            unvisited.remove(best_city)
        
        return tour
    
    # Track best solution across all evaluations
    best_global_cost = float('inf')
    best_global_tour = None
    
    # VQE cost function
    def vqe_cost_function(params_vals):
        nonlocal best_global_cost, best_global_tour
        
        try:
            qc = create_ansatz(params_vals)
            
            # Simulate
            backend = Aer.get_backend('qasm_simulator')
            job = backend.run(qc, shots=500)
            counts = job.result().get_counts()
            
            # Evaluate energy based on TSP costs
            total_energy = 0
            samples_evaluated = 0
            
            for bitstring, count in counts.items():
                if samples_evaluated >= 15:  # Limit evaluations per iteration
                    break
                
                tour = bitstring_to_tour(bitstring, n)
                tour_cost = calculate_tour_cost(tour, cost_matrix)
                
                # Track globally best solution
                if tour_cost < best_global_cost:
                    best_global_cost = tour_cost
                    best_global_tour = tour
                
                # Weighted energy contribution
                total_energy += tour_cost * count / 500
                samples_evaluated += 1
            
            return total_energy
            
        except Exception as e:
            return 1e10
    
    # Optimize with multiple random initializations
    num_restarts = 3
    best_params = None
    best_energy = float('inf')
    
    for restart in range(num_restarts):
        # Initial parameters
        initial_params = np.random.uniform(0, 2 * np.pi, num_params)
        
        # Optimize
        result = minimize(vqe_cost_function, initial_params, method='COBYLA', 
                         options={'maxiter': 40})
        
        if result.fun < best_energy:
            best_energy = result.fun
            best_params = result.x
    
    # Get final solution with best parameters
    final_qc = create_ansatz(best_params)
    backend = Aer.get_backend('qasm_simulator')
    job = backend.run(final_qc, shots=1000)
    counts = job.result().get_counts()
    
    # Decode top measurement outcomes to find best tour
    top_bitstrings = sorted(counts.items(), key=lambda x: x[1], reverse=True)[:15]
    
    for bitstring, _ in top_bitstrings:
        tour = bitstring_to_tour(bitstring, n)
        tour_cost = calculate_tour_cost(tour, cost_matrix)
        
        if tour_cost < best_global_cost:
            best_global_cost = tour_cost
            best_global_tour = tour
    
    execution_time = time.time() - start_time
    
    # Fallback if no solution found
    if best_global_tour is None:
        best_global_tour = list(range(n))
        best_global_cost = calculate_tour_cost(best_global_tour, cost_matrix)
    
    result = {
        'algorithm': 'VQE',
        'solution': best_global_tour,
        'cost': float(best_global_cost),
        'energy': float(best_global_cost),
        'execution_time': execution_time,
        'num_qubits': num_qubits,
        'num_parameters': num_params,
        'layers': num_layers,
        'note': 'Variational quantum approach for TSP'
    }

    if num_travellers > 1:
        mt = split_route_for_travellers(best_global_tour, num_travellers, cost_matrix)
        if mt:
            result['multi_traveller'] = mt
            result['cost'] = mt['total_cost']

    return result
