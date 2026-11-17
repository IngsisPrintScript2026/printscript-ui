import '../support/commands';

/**
 * Escribe el access token de Auth0 del usuario de Cypress en el archivo OUT,
 * para herramientas que hablan con la API directo (p. ej. el stress test de
 * Locust en snippet-searcher-infra/loadtest). Vence en ~24 h.
 *
 *   npx cypress run --config specPattern=cypress/seed/token.cy.ts \
 *     --env OUT=/ruta/token.txt
 */
it('token', () => {
  cy.loginToAuth0(Cypress.env('AUTH0_USERNAME'), Cypress.env('AUTH0_PASSWORD'));
  cy.visit('/');
  cy.window().then((win) => {
    const key = Object.keys(win.localStorage).find((k) => k.startsWith('@@auth0spajs@@') && !k.includes('@@user@@'))!;
    cy.writeFile(Cypress.env('OUT'), JSON.parse(win.localStorage.getItem(key)!).body.access_token, { log: false });
  });
});
