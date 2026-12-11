import { RichieContextFactory } from 'utils/test/factories/richie';
import { APIBackend } from 'types/api';
import { LMSBackend } from 'types/commonDataProps';

jest.mock('utils/indirection/window', () => ({
  location: {
    pathname: '/courses/a-test-course/',
    assign: jest.fn(),
  },
}));

describe('API Authentication', () => {
  const setup = (lmsBackends: LMSBackend[]) => {
    jest.doMock('utils/context', () => ({
      __esModule: true,
      default: RichieContextFactory({
        authentication: {
          backend: APIBackend.OPENEDX_HAWTHORN,
          endpoint: 'https://edx.endpoint',
        },
        lms_backends: lmsBackends,
      }).one(),
    }));
    const { AuthenticationApi } = require('./authentication');
    const { location } = require('utils/indirection/window');
    return { AuthenticationApi, location };
  };

  beforeEach(() => {
    jest.resetModules();
  });

  it('uses the next_url of the LMS backend sharing the authentication endpoint', () => {
    const { AuthenticationApi, location } = setup([
      {
        backend: APIBackend.OPENEDX_HAWTHORN,
        endpoint: 'https://other.endpoint',
        course_regexp: '.*other.org/.*',
        next_url: 'richie-other',
      },
      {
        backend: APIBackend.OPENEDX_HAWTHORN,
        endpoint: 'https://edx.endpoint',
        course_regexp: '.*edx.org/.*',
        next_url: 'richie-site',
      },
    ]);

    AuthenticationApi.login();
    expect(location.assign).toHaveBeenCalledWith(
      'https://edx.endpoint/login?next=richie-site/courses/a-test-course/',
    );

    AuthenticationApi.register();
    expect(location.assign).toHaveBeenCalledWith(
      'https://edx.endpoint/register?next=richie-site/courses/a-test-course/',
    );
  });

  it('uses the default "richie" next prefix if the LMS backend has no next_url', () => {
    const { AuthenticationApi, location } = setup([
      {
        backend: APIBackend.OPENEDX_HAWTHORN,
        endpoint: 'https://edx.endpoint',
        course_regexp: '.*edx.org/.*',
      },
    ]);

    AuthenticationApi.login();
    expect(location.assign).toHaveBeenCalledWith(
      'https://edx.endpoint/login?next=richie/courses/a-test-course/',
    );
  });

  it('uses the default "richie" next prefix if no LMS backend shares the authentication endpoint', () => {
    const { AuthenticationApi, location } = setup([
      {
        backend: APIBackend.OPENEDX_HAWTHORN,
        endpoint: 'https://other.endpoint',
        course_regexp: '.*other.org/.*',
        next_url: 'richie-other',
      },
    ]);

    AuthenticationApi.login();
    expect(location.assign).toHaveBeenCalledWith(
      'https://edx.endpoint/login?next=richie/courses/a-test-course/',
    );
  });
});
