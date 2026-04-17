import numpy as np
import itertools
import time
from algorithms.multi_traveller import split_route_for_travellers

def solve_brute_force(problem_instance, problem_type='tsp', num_travellers=1):
    """
    Brute Force solver - tries ALL possible routes and picks the cheapest one.
    Guaranteed optimal for small problems (up to ~10 cities).
    """
    start_time = time.time()
    cost_matrix = np.array(problem_instance)
    n = len(cost_matrix)

    if n > 10:
        best_cost = float('inf')
        best_solution = list(range(n))
        num_samples = min(10000, 2 ** n)
        for _ in range(num_samples):
            solution = list(range(n))
            np.random.shuffle(solution)
            cost = sum(cost_matrix[solution[i]][solution[i+1]] for i in range(n-1))
            cost += cost_matrix[solution[-1]][solution[0]]
            if cost < best_cost:
                best_cost = cost
                best_solution = solution
        execution_time = time.time() - start_time
        result = {
            'algorithm': 'Brute Force (Sampled)',
            'solution': best_solution,
            'cost': float(best_cost),
            'execution_time': execution_time,
            'solutions_checked': num_samples
        }
    else:
        best_cost = float('inf')
        best_solution = None
        solutions_checked = 0
        for perm in itertools.permutations(range(n)):
            solutions_checked += 1
            solution = list(perm)
            cost = sum(cost_matrix[solution[i]][solution[i+1]] for i in range(n-1))
            cost += cost_matrix[solution[-1]][solution[0]]
            if cost < best_cost:
                best_cost = cost
                best_solution = solution
        execution_time = time.time() - start_time
        result = {
            'algorithm': 'Brute Force',
            'solution': best_solution,
            'cost': float(best_cost),
            'execution_time': execution_time,
            'solutions_checked': solutions_checked
        }

    if num_travellers > 1:
        mt = split_route_for_travellers(result['solution'], num_travellers, cost_matrix)
        if mt:
            result['multi_traveller'] = mt
            result['cost'] = mt['total_cost']

    return result
