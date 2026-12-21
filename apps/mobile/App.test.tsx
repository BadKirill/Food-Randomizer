import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import App from './App';
import { createMvpAnalytics } from './src/analytics';
import type { ProductEventEnvelope } from '@food/contracts';

jest.mock('./src/config/api', () => ({
  API_BASE_URL: 'http://localhost:3000',
  DEFAULT_LOGIN_EMAIL: 'tester@foodrandomizer.app',
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const secureStore = SecureStore as jest.Mocked<typeof SecureStore>;

function createJsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
  } as Response;
}

function recordingSession() {
  const sent: ProductEventEnvelope[] = [];
  let id = 0;
  const uuid = () => '00000000-0000-4000-8000-' + String(++id).padStart(12, '0');
  const analytics = createMvpAnalytics({
    sessionId: uuid(), anonymousId: uuid(), appVersion: '1.0.0', environment: 'test',
    now: Date.now, uuid, send: e => { sent.push(e); },
  });
  return { sent, analytics };
}

describe('Mobile MVP flows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    secureStore.getItemAsync.mockResolvedValue(null);
    secureStore.setItemAsync.mockResolvedValue(undefined);
    secureStore.deleteItemAsync.mockResolvedValue(undefined);
    global.fetch = jest.fn();
  });

  it('records auto-display only on modal show and never includes private dish or filter data', async () => {
    const { sent, analytics } = recordingSession();
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(createJsonResponse({
        dish: { id: 'private-id', name: 'Private bowl', ingredients: [], steps: ['secret'], addOnGroups: [] },
      }))
      .mockResolvedValueOnce(createJsonResponse({ message: 'No dishes available' }, 404));
    render(<App analytics={analytics} />);
    fireEvent.press(screen.getByText('All'));
    fireEvent.press(screen.getByText('Vegan'));
    fireEvent(screen.getByTestId('random-action-button'), 'pressOut');
    await screen.findByText('Your Dish');
    expect(sent.map(e => e.eventName)).toEqual(['app_opened', 'random_screen_viewed', 'filters_opened', 'filter_changed', 'pick_clicked']);
    fireEvent(screen.getByTestId('random-dish-modal'), 'show');
    fireEvent(screen.getByTestId('random-dish-modal'), 'show');
    fireEvent.press(screen.getByText('Close'));
    fireEvent(screen.getByTestId('random-action-button'), 'pressOut');
    await waitFor(() => expect(sent.map(e => e.eventName)).toContain('mvp_empty_observed'));
    fireEvent.press(screen.getByText('Manage'));
    expect(sent.slice(5).map(e => e.eventName)).toEqual(['recommendation_shown', 'recipe_opened',
      'recommendation_closed', 'another_option_clicked', 'mvp_empty_observed', 'manage_viewed']);
    expect(JSON.stringify(sent)).not.toMatch(/private|secret|vegan|tester@|localhost/i);
  });

  it('sends public random request with dishType filter when selected', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce(
      createJsonResponse({
          dish: {
            id: 'd1',
            name: 'Vegan Bowl',
            description: 'desc',
            dishType: 'vegan',
            ingredients: [{ name: 'tofu' }],
            steps: ['cook'],
            addOnGroups: [{ groupKey: 'can_add', options: ['sesame'], selected: 'sesame' }],
          },
          selectionMeta: {
            cooldownApplied: 4,
            fallbackRelaxationUsed: false,
          },
        }),
    );

    render(<App />);

    fireEvent.press(screen.getByText('All'));
    fireEvent.press(screen.getByText('Vegan'));
    fireEvent(screen.getByTestId('random-action-button'), 'pressIn');
    fireEvent(screen.getByTestId('random-action-button'), 'pressOut');

    let randomCall: [string, { method?: string; headers?: Record<string, string>; body?: string }?] | undefined;
    await waitFor(() => {
      randomCall = (global.fetch as jest.Mock).mock.calls.find((call) => {
        const url = call[0] as string;
        return url.includes('/random?');
      });
      expect(randomCall).toBeTruthy();
    });
    if (!randomCall) {
      throw new Error('Expected /random request to be sent');
    }
    const [url, options] = randomCall;
    expect(url).toContain('dishType=vegan');
    expect(options).toBeUndefined();
  }, 15_000);

  it('observes successful registration and creation without exposing the form', async () => {
    const { sent, analytics } = recordingSession();
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(createJsonResponse({
        token: 'private-token', user: { id: 'user-1', email: 'tester@foodrandomizer.app' },
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      }))
      .mockResolvedValueOnce(createJsonResponse([]))
      .mockResolvedValueOnce(createJsonResponse({ id: 'private-dish' }))
      .mockResolvedValueOnce(createJsonResponse([]));
    render(<App analytics={analytics} />);
    fireEvent.press(screen.getByText('Manage'));
    fireEvent.changeText(screen.getByPlaceholderText('Password (min 8 chars)'), 'private-password');
    fireEvent.press(screen.getByText('Register'));
    await screen.findByText('Logged in: tester@foodrandomizer.app');
    fireEvent.changeText(screen.getByPlaceholderText('Dish name'), 'Private name');
    fireEvent.changeText(screen.getByPlaceholderText('Ingredients (one per line)'), 'Private ingredient');
    fireEvent.changeText(screen.getByPlaceholderText('Steps (one per line)'), 'Private step');
    fireEvent.press(screen.getByText('Save Dish'));
    await waitFor(() => expect(sent.slice(3).map(e => e.eventName)).toEqual([
      'signup_started', 'mvp_signup_observed', 'mvp_creation_observed',
    ]));
    expect(JSON.stringify(sent)).not.toMatch(/private|tester@|foodrandomizer|user-1/i);
  });

  it('restores a valid stored session', async () => {
    secureStore.getItemAsync.mockResolvedValueOnce(
      JSON.stringify({
        token: 'test-session-token',
        user: { id: 'user-1', email: 'tester@foodrandomizer.app' },
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      }),
    );

    render(<App />);

    fireEvent.press(screen.getByText('Manage'));
    expect(await screen.findByText('Logged in: tester@foodrandomizer.app')).toBeTruthy();
  });

  it('does not send create request when required fields are empty', async () => {
    render(<App />);

    fireEvent.press(screen.getByText('Manage'));
    expect(screen.getByText('Login or register to open dish management.')).toBeTruthy();
    expect(screen.queryByText('Clear All')).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('loads selected dish into edit mode and shows Save Changes', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(
        createJsonResponse({
          token: 'test-session-token',
          user: { id: 'user-1', email: 'tester@foodrandomizer.app' },
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            id: 'dish-1',
            name: 'Dish One',
            description: 'd',
            dishType: 'vegan',
            createdAt: new Date().toISOString(),
          },
        ]),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          id: 'dish-1',
          name: 'Dish One',
          description: 'd',
          dishType: 'vegan',
          createdById: 'user-1',
          createdBy: 'tester@foodrandomizer.app',
          ingredients: [{ name: 'tofu' }],
          steps: ['cook'],
          addOnGroups: [{ groupKey: 'can_add', options: ['sesame'] }],
        }),
      );

    render(<App />);
    fireEvent.press(screen.getByText('Manage'));
    fireEvent.changeText(screen.getByPlaceholderText('Password (min 8 chars)'), 'password123');
    fireEvent.press(screen.getByTestId('auth-login-button'));
    await screen.findByText('Logged in: tester@foodrandomizer.app');
    fireEvent.press(screen.getByText('Dishes List'));

    await waitFor(() => expect(screen.getByText('Dish One')).toBeTruthy());
    fireEvent.press(screen.getByTestId('dish-row-dish-1'));

    expect(await screen.findByText('Edit This Dish')).toBeTruthy();
    fireEvent.press(screen.getByText('Edit This Dish'));

    expect(await screen.findByText('Save Changes')).toBeTruthy();
  });

  it('archives selected dish with DELETE request', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(
        createJsonResponse({
          token: 'test-session-token',
          user: { id: 'user-1', email: 'tester@foodrandomizer.app' },
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            id: 'dish-1',
            name: 'Dish One',
            description: 'd',
            dishType: 'vegan',
            createdAt: new Date().toISOString(),
          },
        ]),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          id: 'dish-1',
          name: 'Dish One',
          description: 'd',
          dishType: 'vegan',
          createdById: 'user-1',
          createdBy: 'tester@foodrandomizer.app',
          ingredients: [{ name: 'tofu' }],
          steps: ['cook'],
          addOnGroups: [{ groupKey: 'can_add', options: ['sesame'] }],
        }),
      )
      .mockResolvedValueOnce(createJsonResponse({ id: 'dish-1', archivedAt: new Date().toISOString() }))
      .mockResolvedValueOnce(createJsonResponse([]));

    const { sent, analytics } = recordingSession();
    render(<App analytics={analytics} />);

    fireEvent.press(screen.getByText('Manage'));
    fireEvent.changeText(screen.getByPlaceholderText('Password (min 8 chars)'), 'password123');
    fireEvent.press(screen.getByTestId('auth-login-button'));
    await screen.findByText('Logged in: tester@foodrandomizer.app');
    fireEvent.press(screen.getByText('Dishes List'));
    await waitFor(() => expect(screen.getByText('Dish One')).toBeTruthy());
    fireEvent.press(screen.getByTestId('dish-row-dish-1'));
    expect(await screen.findByText('Archive Dish')).toBeTruthy();

    fireEvent.press(screen.getByTestId('dish-archive-button'));
    expect(await screen.findByText('Move out of your active list?')).toBeTruthy();
    fireEvent.press(screen.getByTestId('dish-confirm-action'));

    await waitFor(() => {
      const deleteCall = (global.fetch as jest.Mock).mock.calls.find((call) => {
        const options = call[1] as { method?: string } | undefined;
        return options?.method === 'DELETE';
      });
      expect(deleteCall).toBeTruthy();
      expect(sent.filter(event => event.eventName === 'mvp_archive_observed')).toHaveLength(1);
    });
  });

  it('loads archived dishes and unarchives from list', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(
        createJsonResponse({
          token: 'test-session-token',
          user: { id: 'user-1', email: 'tester@foodrandomizer.app' },
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        }),
      )
      .mockResolvedValueOnce(createJsonResponse([]))
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            id: 'dish-2',
            name: 'Archived Dish',
            description: 'old',
            dishType: 'vegan',
            createdAt: new Date().toISOString(),
            archivedAt: new Date().toISOString(),
            createdById: 'user-1',
            createdBy: 'tester@foodrandomizer.app',
          },
        ]),
      )
      .mockResolvedValueOnce(createJsonResponse({ id: 'dish-2', archivedAt: null }))
      .mockResolvedValueOnce(createJsonResponse([]));

    render(<App />);
    fireEvent.press(screen.getByText('Manage'));
    fireEvent.changeText(screen.getByPlaceholderText('Password (min 8 chars)'), 'password123');
    fireEvent.press(screen.getByTestId('auth-login-button'));
    await screen.findByText('Logged in: tester@foodrandomizer.app');
    fireEvent.press(screen.getByText('Dishes List'));
    fireEvent.press(screen.getByText('Archived'));

    await waitFor(() => expect(screen.getByText('Archived Dish')).toBeTruthy());
    fireEvent.press(screen.getByTestId('dish-unarchive-dish-2'));
    expect(await screen.findByText('Bring this dish back?')).toBeTruthy();
    fireEvent.press(screen.getByTestId('dish-confirm-action'));

    await waitFor(() => {
      const postCall = (global.fetch as jest.Mock).mock.calls.find((call) => {
        const url = call[0] as string;
        const options = call[1] as { method?: string } | undefined;
        return url.includes('/dishes/dish-2/unarchive') && options?.method === 'POST';
      });
      expect(postCall).toBeTruthy();
    });
  });

  it('shows a useful empty state for a filtered dish list', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(
        createJsonResponse({
          token: 'test-session-token',
          user: { id: 'user-1', email: 'tester@foodrandomizer.app' },
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        }),
      )
      .mockResolvedValue(createJsonResponse([]));

    render(<App />);
    fireEvent.press(screen.getByText('Manage'));
    fireEvent.changeText(screen.getByPlaceholderText('Password (min 8 chars)'), 'password123');
    fireEvent.press(screen.getByTestId('auth-login-button'));
    await screen.findByText('Logged in: tester@foodrandomizer.app');
    fireEvent.press(screen.getByText('Dishes List'));
    fireEvent.press(screen.getByText('Vegetarian'));

    expect(await screen.findByText('No vegetarian dishes found')).toBeTruthy();
    expect(screen.getByText('Try another filter or add a new dish with this type.')).toBeTruthy();
  });

  it('shows view-only actions for a dish created by someone else', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(
        createJsonResponse({
          token: 'test-session-token',
          user: { id: 'user-1', email: 'tester@foodrandomizer.app' },
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            id: 'dish-foreign',
            name: 'Shared Soup',
            dishType: 'usual',
            createdAt: new Date().toISOString(),
            createdById: 'user-2',
            createdBy: 'friend@example.com',
          },
        ]),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          id: 'dish-foreign',
          name: 'Shared Soup',
          dishType: 'usual',
          createdAt: new Date().toISOString(),
          createdById: 'user-2',
          createdBy: 'friend@example.com',
          ingredients: [{ name: 'broth' }],
          steps: ['warm'],
          addOnGroups: [],
        }),
      );

    render(<App />);
    fireEvent.press(screen.getByText('Manage'));
    fireEvent.changeText(screen.getByPlaceholderText('Password (min 8 chars)'), 'password123');
    fireEvent.press(screen.getByTestId('auth-login-button'));
    await screen.findByText('Logged in: tester@foodrandomizer.app');
    fireEvent.press(screen.getByText('Dishes List'));
    await screen.findByText('Shared Soup');
    fireEvent.press(screen.getByTestId('dish-row-dish-foreign'));

    expect(await screen.findByText('View only')).toBeTruthy();
    expect(screen.queryByText('Edit This Dish')).toBeNull();
    expect(screen.queryByText('Archive Dish')).toBeNull();
  });
});
