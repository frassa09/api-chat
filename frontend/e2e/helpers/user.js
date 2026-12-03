/**
 * Gera dados de usuário fictícios e únicos.
 * - numero aleatório no e-mail evita colisão com UniqueConstraint (users.email).
 * - name entre 5 e 30 caracteres  -> exigido pelo createUserSchema (zod).
 * - password entre 6 e 30         -> exigido pelo createUserSchema (zod).
 */
export function fakeUser() {
  const numero = Math.floor(Math.random() * 1_000_000_000);
  return {
    name: 'Teste Playwright',
    email: `aluno.${numero}@ficticio.com`,
    password: 'SenhaTeste123',
  };
}
