import '../support/commands';
import { AUTH0_USERNAME, AUTH0_PASSWORD } from "../support/constants";

// US #11 and #14: all PrintScript rules are loaded, can be toggled and saved,
// and new ones can be added and deleted.
describe('Rules (REAL E2E + Auth0)', () => {
  beforeEach(() => {
    cy.loginToAuth0(AUTH0_USERNAME, AUTH0_PASSWORD);
    cy.intercept('GET', '**/rules?type=*').as('getRules');
    cy.visit('/rules');
    cy.wait('@getRules');
  });

  it('lists every PrintScript rule of both types', () => {
    cy.get('[data-testid="rules-LINT"] [data-testid^="rule-"]').should('have.length.at.least', 3);
    cy.get('[data-testid="rules-FORMATTING"] [data-testid^="rule-"]').should('have.length.at.least', 13);
    cy.get('[data-testid="rule-identifier_format"]').should('exist');
    cy.get('[data-testid="rule-if-brace-below-line"]').should('exist');
  });

  it('activates a rule, saves it and keeps it after reloading', () => {
    cy.intercept('PUT', '**/rules/update').as('saveRules');
    const toggle = () => cy.get('[data-testid="rule-if-brace-below-line"] input[type="checkbox"]');

    toggle().then($input => {
      const wasActive = $input.is(':checked');
      toggle().click();
      cy.get('[data-testid="rules-FORMATTING"]').contains('button', 'Guardar').click();
      cy.wait('@saveRules').its('response.statusCode').should('eq', 200);

      cy.reload();
      cy.wait('@getRules');
      toggle().should(wasActive ? 'not.be.checked' : 'be.checked');
    });
  });

  it('adds a new rule, rejects a duplicate and deletes it', () => {
    const name = `indent-size-${Date.now()}`;
    const lint = () => cy.get('[data-testid="rules-LINT"]');
    cy.intercept('POST', '**/rules?*').as('createRule');

    lint().find('input').filter('[placeholder="indent-size"]').type(name);
    lint().find('input').filter('[placeholder="4"]').type('2');
    lint().contains('button', 'Agregar').click();
    cy.wait('@createRule').its('response.statusCode').should('eq', 200);
    cy.get(`[data-testid="rule-${name}"] input[type="checkbox"]`).should('be.checked');

    lint().find('input').filter('[placeholder="indent-size"]').type(name);
    lint().find('input').filter('[placeholder="4"]').type('3');
    lint().contains('button', 'Agregar').click();
    cy.wait('@createRule').its('response.statusCode').should('eq', 409);
    lint().contains('Ya tenés la regla');

    cy.get(`[aria-label="Borrar ${name}"]`).click();
    cy.get(`[data-testid="rule-${name}"]`).should('not.exist');
  });
});
