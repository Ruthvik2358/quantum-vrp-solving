import numpy as np
import time
from algorithms.multi_traveller import split_route_for_travellers

def solve_nearest_neighbor(problem_instance, problem_type='tsp', num_travellers=1):
    """
    Nearest Neighbor - tries starting from every city and picks the best result.
    Better than basic Greedy because it tries multiple starting points.
    """
    start_time = time.time()
    cost_matrix = np.array(problem_instance)
    n = len(cost_matrix)

    best_cost = float('inf')
    best_solution = None

    for start_city in range(n):
        current = start_city
        solution = [current]
        unvisited = set(range(n)) - {start_city}
        total_cost = 0

        while unvisited:
            nearest = min(unvisited, key=lambda city: cost_matrix[current][city])
            total_cost += cost_matrix[current][nearest]
            current = nearest
            solution.append(current)
            unvisited.remove(current)

        total_cost += cost_matrix[current][solution[0]]

        if total_cost < best_cost:
            best_cost = total_cost
            best_solution = solution

    execution_time = time.time() - start_time

    result = {
        'algorithm': 'Nearest Neighbor',
        'solution': best_solution,
        'cost': float(best_cost),
        'execution_time': execution_time,
        'starting_points_tried': n
    }

    if num_travellers > 1:
        mt = split_route_for_travellers(best_solution, num_travellers, cost_matrix)
        if mt:
            result['multi_traveller'] = mt
            result['cost'] = mt['total_cost']

    return result
