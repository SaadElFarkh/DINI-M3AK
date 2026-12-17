<?php
/**
 * Minimal regex router with named numeric parameters.
 */
final class Router
{
    private array $routes = [];

    public function add(string $method, string $pattern, array $handler): void
    {
        $regex = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>\d+)', $pattern) . '$#';
        $this->routes[] = [
            'method'  => strtoupper($method),
            'pattern' => $pattern,
            'regex'   => $regex,
            'handler' => $handler,
        ];
    }

    public function get(string $p, array $h): void    { $this->add('GET', $p, $h); }
    public function post(string $p, array $h): void   { $this->add('POST', $p, $h); }
    public function put(string $p, array $h): void    { $this->add('PUT', $p, $h); }
    public function patch(string $p, array $h): void  { $this->add('PATCH', $p, $h); }
    public function delete(string $p, array $h): void { $this->add('DELETE', $p, $h); }

    public function dispatch(Request $request): void
    {
        $pathMatched = false;
        foreach ($this->routes as $route) {
            if (!preg_match($route['regex'], $request->path, $matches)) {
                continue;
            }
            $pathMatched = true;
            if ($route['method'] !== $request->method && !($request->method === 'HEAD' && $route['method'] === 'GET')) {
                continue;
            }
            $params = [];
            foreach ($matches as $key => $value) {
                if (!is_int($key)) {
                    $params[$key] = $value;
                }
            }
            [$class, $method] = $route['handler'];
            if (!class_exists($class) || !method_exists($class, $method)) {
                throw new HttpException(500, 'ROUTE_HANDLER_MISSING', 'Handler introuvable.');
            }
            $controller = new $class();
            $controller->$method($request, $params);
            return;
        }

        if ($pathMatched) {
            throw new HttpException(405, 'METHOD_NOT_ALLOWED', 'Méthode HTTP non autorisée.');
        }
        throw new HttpException(404, 'NOT_FOUND', 'Ressource introuvable.');
    }
}
