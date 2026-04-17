import numpy as np
import time
from algorithms.multi_traveller import split_route_for_travellers

def solve_greedy(problem_instance, problem_type='tsp', num_travellers=1):
    """
    Greedy algorithm - always picks the nearest unvisited city next.
    Fast but not guaranteed optimal.
    """
    start_time = time.time()
    cost_matrix = np.array(problem_instance)
    n = len(cost_matrix)

    current = 0
    solution = [current]
    unvisited = set(range(1, n))
    total_cost = 0

    while unvisited:
        nearest = min(unvisited, key=lambda city: cost_matrix[current][city])
        total_cost += cost_matrix[current][nearest]
        current = nearest
        solution.append(current)
        unvisited.remove(current)

    total_cost += cost_matrix[current][solution[0]]
    execution_time = time.time() - start_time

    result = {
        'algorithm': 'Greedy',
        'solution': solution,
        'cost': float(total_cost),
        'execution_time': execution_time
    }

    if num_travellers > 1:
        mt = split_route_for_travellers(solution, num_travellers, cost_matrix)
        if mt:
            result['multi_traveller'] = mt
            result['cost'] = mt['total_cost']

    return result
