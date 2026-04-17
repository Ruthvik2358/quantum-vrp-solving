import numpy as np
import time
from scipy.optimize import minimize

from qiskit import QuantumCircuit
from qiskit.circuit import Parameter
from qiskit_aer import AerSimulator


# =========================================================
# Utility Functions
# =========================================================

def calculate_tour_cost(tour, matrix):
    cost = 0
    for i in range(len(tour) - 1):
        cost += matrix[tour[i]][tour[i + 1]]
    cost += matrix[tour[-1]][tour[0]]
    return cost


def bitstring_to_tour(bitstring, n, cost_matrix):
    bits = [int(b) for b in bitstring[::-1]]

    preferences = {}
    for i in range(min(len(bits), n)):
        preferences[i] = bits[i] + np.random.random() * 0.1

    tour = [0]
    unvisited = set(range(1, n))

    while unvisited:
        current = tour[-1]
        scores = {}

        for city in unvisited:
            distance_score = 1.0 / (cost_matrix[current][city] + 0.1)
            quantum_score = preferences.get(city, 0.5)
            scores[city] = 0.7 * distance_score + 0.3 * quantum_score

        next_city = max(unvisited, key=lambda c: scores[c])
        tour.append(next_city)
        unvisited.remove(next_city)

    return tour


# =========================================================
# MAIN ENTRY FUNCTION (FIXED)
# =========================================================

def solve_qaoa(problem_instance, problem_type='tsp', num_travelers=1):
    """
    Main entry function.
    Automatically decides whether to solve TSP or VRP.
    """

    if problem_type == "vrp" and num_travelers > 1:
        return solve_vrp_qaoa(problem_instance, num_travelers)
    else:
        return solve_tsp_qaoa(problem_instance)


# =========================================================
# QAOA TSP Solver
# =========================================================

def solve_tsp_qaoa(problem_instance):

    start_time = time.time()

    cost_matrix = np.array(problem_instance)
    n = len(cost_matrix)

    if n > 8:
        num_qubits = 8
        p = 2
    else:
        num_qubits = n
        p = 3

    beta = [Parameter(f'b{i}') for i in range(p)]
    gamma = [Parameter(f'g{i}') for i in range(p)]

    qc = QuantumCircuit(num_qubits)

    for q in range(num_qubits):
        qc.h(q)

    for layer in range(p):

        for i in range(num_qubits):
            for j in range(i + 1, num_qubits):
                if i < n and j < n:
                    weight = cost_matrix[i][j] / np.max(cost_matrix)
                    qc.rzz(gamma[layer] * weight, i, j)

        for q in range(num_qubits):
            qc.rx(beta[layer], q)

    qc.measure_all()

    simulator = AerSimulator()

    best_cost = float('inf')
    best_tour = None

    def cost_function(params):
        nonlocal best_cost, best_tour

        beta_vals = params[:p]
        gamma_vals = params[p:]

        param_dict = {}
        for i in range(p):
            param_dict[beta[i]] = beta_vals[i]
            param_dict[gamma[i]] = gamma_vals[i]

        bound = qc.assign_parameters(param_dict)
        job = simulator.run(bound, shots=500)
        counts = job.result().get_counts()

        expectation = 0

        for bitstring, count in counts.items():
            tour = bitstring_to_tour(bitstring, n, cost_matrix)
            tour_cost = calculate_tour_cost(tour, cost_matrix)

            if tour_cost < best_cost:
                best_cost = tour_cost
                best_tour = tour

            expectation += tour_cost * count / 500

        return expectation

    initial = np.random.uniform(0, 2 * np.pi, 2 * p)
    minimize(cost_function, initial, method='COBYLA',
             options={'maxiter': 40})

    execution_time = time.time() - start_time

    if best_tour is None:
        best_tour = list(range(n))
        best_cost = calculate_tour_cost(best_tour, cost_matrix)

    return {
        "algorithm": "QAOA-TSP",
        "solution": best_tour,
        "cost": float(best_cost),
        "execution_time": execution_time,
        "num_qubits": num_qubits
    }


# =========================================================
# Multi-Traveller VRP Solver
# =========================================================

def solve_vrp_qaoa(problem_instance, num_travelers=2):

    start_time = time.time()

    cost_matrix = np.array(problem_instance)
    n = len(cost_matrix)

    if num_travelers >= n:
        num_travelers = n - 1

    cities = list(range(1, n))
    clusters = [[] for _ in range(num_travelers)]

    for i, city in enumerate(cities):
        clusters[i % num_travelers].append(city)

    routes = []
    total_cost = 0

    for cluster in clusters:

        if not cluster:
            continue

        sub_nodes = [0] + cluster
        sub_matrix = cost_matrix[np.ix_(sub_nodes, sub_nodes)]

        result = solve_tsp_qaoa(sub_matrix)

        mapped_route = [sub_nodes[i] for i in result["solution"]]

        routes.append(mapped_route)
        total_cost += result["cost"]

    execution_time = time.time() - start_time

    return {
        "algorithm": "QAOA-VRP",
        "routes": routes,
        "total_cost": float(total_cost),
        "execution_time": execution_time,
        "num_travelers": num_travelers
    }