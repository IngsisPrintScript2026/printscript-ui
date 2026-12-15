import '../support/commands';

it('token', () => {
  cy.loginToAuth0(Cypress.env('AUTH0_USERNAME'), Cypress.env('AUTH0_PASSWORD'));
  cy.visit('/');
  cy.window().then((win) => {
    const key = Object.keys(win.localStorage).find((k) => k.startsWith('@@auth0spajs@@') && !k.includes('@@user@@'))!;
    cy.writeFile(Cypress.env('OUT'), JSON.parse(win.localStorage.getItem(key)!).body.access_token, { log: false });
  });
});
