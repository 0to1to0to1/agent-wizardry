# Backend rules

Rules for server code.

1. Validate and clean all input at the boundary. Never trust client data.
2. Handle every response state explicitly: success, validation error, auth error, not found, server error. Use consistent status codes and one error shape: the one the codebase already uses, if it has one.
3. Make a mutating endpoint idempotent where retries are possible: the same request sent twice has the same effect as once.
4. Give every external call a timeout, so one failing service cannot hang the request. Retry with backoff only a call that is safe to repeat: a read, or a write that is idempotent.
5. Reach secrets and credentials with the least access the code needs.
6. Never log sensitive data: passwords, tokens, keys, or personal data.
7. Work that grows with the data (bulk sends, imports, exports) runs outside the request, in a background job. Red flag: a request loops over all users.
8. Before a check rejects a value that passed before, also when the task asks for it, read every place that sends this field. A search for the value is not enough, because code can calculate it. Not proven that nobody sends it: let the value pass, or ask the user. Example: a form turns an empty field into 0, so a new minimum of 1 blocks saving.
