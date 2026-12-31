# Over-engineering

1. Each new file, function, type, option, setting and package: which requirement needs it today?
2. Does the project, the platform or an installed package already do this? Search by what it does, not only by its name, and check test helpers too.
3. Is there a shorter way that is as clear? Describe it.
4. Is anything exported that only its own file uses?
5. Is there code for a case that cannot happen?

Never report input checks, error handling that protects data, security or accessibility as too much.
