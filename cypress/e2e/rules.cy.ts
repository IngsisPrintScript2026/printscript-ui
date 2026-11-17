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
    const toggle = () => cy.get('[aria-label="Activar if-brace-below-line"]');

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
    cy.get(`[aria-label="Activar ${name}"]`).should('be.checked');

    lint().find('input').filter('[placeholder="indent-size"]').type(name);
    lint().find('input').filter('[placeholder="4"]').type('3');
    lint().contains('button', 'Agregar').click();
    cy.wait('@createRule').its('response.statusCode').should('eq', 409);
    lint().contains('Ya tenés la regla');

    cy.get(`[aria-label="Borrar ${name}"]`).click();
    cy.get(`[data-testid="rule-${name}"]`).should('not.exist');
  });

  it('picks values with checkboxes (true/false and the 0, 1 or 2 of the consigna) and saves them', () => {
    cy.intercept('PUT', '**/rules/update').as('saveRules');
    const box = (label: string) => cy.get(`[aria-label="${label}"]`);
    const ensureActive = (name: string) =>
        box(`Activar ${name}`).then($s => { if (!$s.is(':checked')) box(`Activar ${name}`).click(); });

    cy.get('[data-testid="rule-line-breaks-before-println"] [aria-label^="line-breaks-before-println = "]')
        .should('have.length', 3);
    cy.get('[data-testid="rule-enforce-spacing-around-equals"] [aria-label^="enforce-spacing-around-equals = "]')
        .should('have.length', 2);

    ensureActive('line-breaks-before-println');
    ensureActive('enforce-spacing-around-equals');
    // Always pick values different from the saved ones, so the test can be re-run.
    box('line-breaks-before-println = 2').then(($two) => {
      const breaks = $two.is(':checked') ? '1' : '2';
      box('enforce-spacing-around-equals = true').then(($on) => {
        const spaced = $on.is(':checked') ? 'false' : 'true';
        const other = spaced === 'true' ? 'false' : 'true';
        box(`line-breaks-before-println = ${breaks}`).click();
        box(`enforce-spacing-around-equals = ${spaced}`).click();
        box(`enforce-spacing-around-equals = ${other}`).should('not.be.checked');

        cy.get('[data-testid="rules-FORMATTING"]').contains('button', 'Guardar').click();
        cy.wait('@saveRules').its('response.statusCode').should('eq', 200);

        cy.reload();
        cy.wait('@getRules');
        box(`line-breaks-before-println = ${breaks}`).should('be.checked');
        box('line-breaks-before-println = 0').should('not.be.checked');
        box(`enforce-spacing-around-equals = ${spaced}`).should('be.checked');
      });
    });
  });
});
