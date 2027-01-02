// The other tests mock the Actual library, so this checks that the installed one has what the routes call
describe('Installed @actual-app/api', () => {
  it.each([
    'getCategoryAutomations',
    'setCategoryAutomations',
    'getCategoryAutomationCleanup',
    'setCategoryAutomationCleanup',
    'getAutomationCleanupGroups',
    'createAutomationCleanupGroup',
  ])('should expose %s', (method) => {
    expect(typeof jest.requireActual('@actual-app/api')[method]).toBe('function');
  });
});
