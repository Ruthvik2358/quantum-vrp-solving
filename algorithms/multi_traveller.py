import numpy as np

def split_route_for_travellers(full_tour, num_travellers, cost_matrix):
    """
    Split a single TSP tour among multiple travellers.
    City 0 is the depot (start/end for all travellers).
    Remaining cities are divided as evenly as possible.
    Returns list of routes (one per traveller) and total cost.
    """
    if num_travellers <= 1:
        return None  # signal: use single-traveller mode

    n = len(full_tour)
    # Remove depot (0) from split, we'll add it back as start/end
    cities_to_visit = [c for c in full_tour if c != 0]

    # Split cities among travellers
    cities_per_traveller = len(cities_to_visit) // num_travellers
    remainder = len(cities_to_visit) % num_travellers

    routes = []
    idx = 0
    for t in range(num_travellers):
        extra = 1 if t < remainder else 0
        chunk = cities_to_visit[idx: idx + cities_per_traveller + extra]
        idx += cities_per_traveller + extra

        # Each traveller starts and ends at depot (city 0)
        route = [0] + chunk + [0]
        routes.append(route)

    # Calculate cost for each traveller
    traveller_costs = []
    total_cost = 0
    for route in routes:
        cost = 0
        for i in range(len(route) - 1):
            cost += cost_matrix[route[i]][route[i + 1]]
        traveller_costs.append(float(cost))
        total_cost += cost

    return {
        'routes': routes,
        'traveller_costs': traveller_costs,
        'total_cost': float(total_cost)
    }
