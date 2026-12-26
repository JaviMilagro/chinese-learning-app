// The routes of the server's OpenAPI that the app's client can call: no
// parameters, no body and no answer to read, which is all data/api.ts carries.
// Any other stops the generator until the client learns it.

export function routesOf(paths) {
  return (
    Object.entries(paths)
      // /health is the host's, not the app's.
      .filter(([path]) => path !== "/health")
      .flatMap(([path, operations]) =>
        Object.entries(operations).map(([method, operation]) => {
          const route = `${method.toUpperCase()} ${path}`;
          const answer = Object.keys(operation.responses).find((status) =>
            status.startsWith("2"),
          );
          const more =
            (operation.parameters && "parameters") ||
            (operation.requestBody && "a body") ||
            (answer !== "204" && "an answer to read");
          if (more)
            throw new Error(
              `${route} has ${more}: data/api.ts cannot carry it yet`,
            );
          return { route, status: Number(answer) };
        }),
      )
  );
}
