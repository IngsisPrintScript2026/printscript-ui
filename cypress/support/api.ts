/**
 * Helpers for E2E specs: talk to the API as the logged-in Cypress user to set
 * up and clean up data quickly, then exercise the feature through the UI.
 */
export type Headers = { Authorization: string };

export const api = (): string => Cypress.env('BACKEND_URL');

/** The access token the Auth0 SDK keeps in localStorage (call after cy.visit). */
export function withAuth(fn: (headers: Headers) => void) {
  cy.window().then((win) => {
    const key = Object.keys(win.localStorage)
        .find((k) => k.startsWith('@@auth0spajs@@') && !k.includes('@@user@@'));
    expect(key, 'Auth0 token in localStorage').to.exist;
    const token = JSON.parse(win.localStorage.getItem(key!)!).body.access_token;
    fn({ Authorization: `Bearer ${token}` });
  });
}

export function createSnippet(headers: Headers, name: string, content: string, version = '1.0') {
  return cy.request({
    method: 'POST',
    url: `${api()}/snippet/create/text`,
    headers,
    body: { name, description: 'E2E', language: 'printscript', version, content },
  }).its('body.id');
}

export function deleteSnippet(headers: Headers, id: string) {
  cy.request({ method: 'DELETE', url: `${api()}/snippet/${id}`, headers, failOnStatusCode: false });
}

/** Finds a snippet by its (unique) name in the list and opens its detail. */
export function openSnippet(name: string) {
  cy.get('[data-testid="snippet-search-input"] input').clear().type(name);
  cy.contains('[data-testid^="snippet-row-"]', name, { timeout: 20000 }).click();
  cy.contains('h4', name, { timeout: 20000 }).should('be.visible');
}

/**
 * Repeats a request until check() passes (async work: Redis consumers, outbox).
 * Fails after `tries` attempts `waitMs` apart.
 */
export function pollRequest(
    options: Partial<Cypress.RequestOptions>,
    check: (body: any) => boolean,
    tries = 30,
    waitMs = 3000,
): Cypress.Chainable<any> {
  return cy.request({ failOnStatusCode: false, ...options }).then((res) => {
    if (res.status < 300 && check(res.body)) return cy.wrap(res.body);
    if (tries <= 1) throw new Error(`Condition not met: ${options.url} -> ${JSON.stringify(res.body).slice(0, 300)}`);
    cy.wait(waitMs, { log: false });
    return pollRequest(options, check, tries - 1, waitMs);
  });
}
