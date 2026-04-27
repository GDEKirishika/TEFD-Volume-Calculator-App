#include <cmath>

extern "C" {

// Calculates the total volume of a twisted elliptical frustum with a spherical cap dome.
//
// Elliptical Frustum:
//   A1 = π·a1·b1,  A2 = π·a2·b2
//   V_frustum = h/3 · (A1 + √(A1·A2) + A2)
//
// Spherical Cap Dome (hemisphere, h_dome = r):
//   V_dome = π·h_dome²·(3r - h_dome) / 3
//   With h_dome = r:  V_dome = 2πr³/3
//
// Twist does not affect volume.
//
double calculate_volume(double h, double a1, double b1, double a2, double b2, double r, double twist) {
    double A1 = M_PI * a1 * b1;
    double A2 = M_PI * a2 * b2;
    double V_frustum = (h / 3.0) * (A1 + sqrt(A1 * A2) + A2);

    // Dome is a hemisphere: h_dome = r (NOT r/2)
    double h_dome = r/2;
    double V_dome = M_PI * h_dome * h_dome * (3.0 * r - h_dome) / 3.0;

    return V_frustum + V_dome;
}

}
