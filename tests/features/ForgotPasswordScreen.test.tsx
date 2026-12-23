import React from 'react';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import {authApi} from '@/core/api/authApi';
import {ForgotPasswordScreen} from '@/features/authentication/screens/ForgotPasswordScreen';
import {
  IDENTIFIER_REQUIRED_MESSAGE,
  OTP_MESSAGE,
  PASSWORDS_MISMATCH_MESSAGE,
  PASSWORD_LENGTH_MESSAGE,
} from '@/features/authentication/validation';

type ForgotProps = React.ComponentProps<typeof ForgotPasswordScreen>;

async function renderForgotPassword() {
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as ForgotProps['navigation'];
  const route = {
    key: 'ForgotPassword',
    name: 'ForgotPassword',
    params: undefined,
  } as unknown as ForgotProps['route'];

  const utils = await render(
    <ForgotPasswordScreen navigation={navigation} route={route} />,
  );
  return {navigation, ...utils};
}

const STEP_ONE_MESSAGE =
  'An OTP has been sent to the email on file. Enter it below to set a new password.';
const GENERIC_STEP_ONE_MESSAGE =
  'If an account exists for this username or email, a 6-digit OTP has been sent to the email on file.';
const RESENT_MESSAGE = 'A new OTP has been sent to the email on file.';

async function goToOtpStep(identifier = 'teacher1') {
  const forgotSpy = jest
    .spyOn(authApi, 'forgotPassword')
    .mockResolvedValue({
      message: 'If the username or email exists, a reset code has been sent.',
      identifier: null,
      email: null,
      reset_token: null,
      reset_expires_at: null,
      user_id: null,
    });
  const utils = await renderForgotPassword();
  await fireEvent.changeText(
    utils.getByTestId('forgot-identifier-input'),
    identifier,
  );
  await fireEvent.press(utils.getByTestId('forgot-send-otp-button'));
  await waitFor(() => {
    expect(utils.getByTestId('forgot-otp-input')).toBeTruthy();
  });
  return {...utils, forgotSpy};
}

describe('ForgotPasswordScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('starts on the identifier step', async () => {
    const {getByText, getByTestId} = await renderForgotPassword();

    expect(getByText('Reset Password')).toBeTruthy();
    expect(getByTestId('forgot-identifier-input')).toBeTruthy();
    expect(getByTestId('forgot-send-otp-button')).toBeTruthy();
    expect(getByTestId('forgot-back-button')).toBeTruthy();
  });

  it('requires a username or email before sending an OTP', async () => {
    const forgotSpy = jest.spyOn(authApi, 'forgotPassword');
    const {getByTestId, findByText} = await renderForgotPassword();

    await fireEvent.press(getByTestId('forgot-send-otp-button'));

    expect(await findByText(IDENTIFIER_REQUIRED_MESSAGE)).toBeTruthy();
    expect(forgotSpy).not.toHaveBeenCalled();
  });

  it('sends an OTP and advances to the OTP step', async () => {
    const forgotSpy = jest
      .spyOn(authApi, 'forgotPassword')
      .mockResolvedValue({
        message: 'If the username or email exists, a reset code has been sent.',
        identifier: 'teacher1',
        email: null,
        reset_token: null,
        reset_expires_at: null,
        user_id: null,
      });
    const {getByTestId, findByText, findByTestId} =
      await renderForgotPassword();

    await fireEvent.changeText(
      getByTestId('forgot-identifier-input'),
      '  teacher1  ',
    );
    await fireEvent.press(getByTestId('forgot-send-otp-button'));

    expect(forgotSpy).toHaveBeenCalledWith('teacher1');
    expect(await findByText(STEP_ONE_MESSAGE)).toBeTruthy();
    expect(await findByText('teacher1')).toBeTruthy();
    expect(await findByTestId('forgot-otp-input')).toBeTruthy();
    expect(await findByTestId('forgot-new-password-input')).toBeTruthy();
    expect(await findByTestId('forgot-confirm-password-input')).toBeTruthy();
    expect(await findByTestId('forgot-reset-button')).toBeTruthy();
  });

  it('still advances with a privacy-preserving message when the request fails', async () => {
    jest
      .spyOn(authApi, 'forgotPassword')
      .mockRejectedValue(new Error('Network Error'));
    const {getByTestId, findByText, findByTestId} =
      await renderForgotPassword();

    await fireEvent.changeText(
      getByTestId('forgot-identifier-input'),
      'unknown@example.com',
    );
    await fireEvent.press(getByTestId('forgot-send-otp-button'));

    expect(await findByText(GENERIC_STEP_ONE_MESSAGE)).toBeTruthy();
    expect(await findByText('unknown@example.com')).toBeTruthy();
    expect(await findByTestId('forgot-otp-input')).toBeTruthy();
  });

  it('sanitises the OTP input to six digits', async () => {
    const {getByTestId, forgotSpy} = await goToOtpStep();
    expect(forgotSpy).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(
      getByTestId('forgot-otp-input'),
      '12a3-4567',
    );

    await waitFor(() => {
      expect(getByTestId('forgot-otp-input').props.value).toBe('123456');
    });
  });

  it('validates OTP, password length and confirmation', async () => {
    const resetSpy = jest.spyOn(authApi, 'resetForgotPassword');
    const {getByTestId, findByText} = await goToOtpStep();

    await fireEvent.press(getByTestId('forgot-reset-button'));
    expect(await findByText(OTP_MESSAGE)).toBeTruthy();
    expect(await findByText(PASSWORD_LENGTH_MESSAGE)).toBeTruthy();
    expect(resetSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(getByTestId('forgot-otp-input'), '654321');
    await fireEvent.changeText(
      getByTestId('forgot-new-password-input'),
      'secret123',
    );
    await fireEvent.changeText(
      getByTestId('forgot-confirm-password-input'),
      'secret124',
    );
    await fireEvent.press(getByTestId('forgot-reset-button'));

    expect(await findByText(PASSWORDS_MISMATCH_MESSAGE)).toBeTruthy();
    expect(resetSpy).not.toHaveBeenCalled();
  });

  it('resets the password and shows the success step', async () => {
    const resetSpy = jest
      .spyOn(authApi, 'resetForgotPassword')
      .mockResolvedValue({
        message: 'Your password has been reset. You can now log in.',
      });
    const {getByTestId, findByText, navigation} = await goToOtpStep(
      'teacher1',
    );

    await fireEvent.changeText(getByTestId('forgot-otp-input'), '654321');
    await fireEvent.changeText(
      getByTestId('forgot-new-password-input'),
      'newsecret123',
    );
    await fireEvent.changeText(
      getByTestId('forgot-confirm-password-input'),
      'newsecret123',
    );
    await fireEvent.press(getByTestId('forgot-reset-button'));

    await waitFor(() => {
      expect(resetSpy).toHaveBeenCalledWith(
        'teacher1',
        '654321',
        'newsecret123',
      );
    });
    expect(await findByText('Password Updated')).toBeTruthy();
    expect(
      await findByText(
        'Your password has been reset successfully. You can now sign in with your new password.',
      ),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('forgot-success-button'));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('shows an API error banner when the reset fails', async () => {
    jest.spyOn(authApi, 'resetForgotPassword').mockRejectedValue({
      response: {data: {detail: 'Invalid or expired OTP'}},
    });
    const {getByTestId, findByTestId, findByText} = await goToOtpStep();

    await fireEvent.changeText(getByTestId('forgot-otp-input'), '123456');
    await fireEvent.changeText(
      getByTestId('forgot-new-password-input'),
      'newsecret123',
    );
    await fireEvent.changeText(
      getByTestId('forgot-confirm-password-input'),
      'newsecret123',
    );
    await fireEvent.press(getByTestId('forgot-reset-button'));

    expect(await findByTestId('forgot-error-banner')).toBeTruthy();
    expect(await findByText('Invalid or expired OTP')).toBeTruthy();
    expect(getByTestId('forgot-reset-button')).toBeTruthy();
  });

  it('resends the OTP and updates the message', async () => {
    const {getByTestId, findByText, forgotSpy} = await goToOtpStep();
    forgotSpy.mockClear();

    await fireEvent.press(getByTestId('forgot-resend-button'));

    await waitFor(() => {
      expect(forgotSpy).toHaveBeenCalledWith('teacher1');
    });
    expect(await findByText(RESENT_MESSAGE)).toBeTruthy();
  });

  it('uses a privacy-preserving message when resending fails', async () => {
    const {getByTestId, findByText, forgotSpy} = await goToOtpStep();
    forgotSpy.mockRejectedValueOnce(new Error('Network Error'));

    await fireEvent.press(getByTestId('forgot-resend-button'));

    expect(
      await findByText(
        'A new OTP has been sent to the email on file, if an account exists.',
      ),
    ).toBeTruthy();
  });

  it('goes back to sign in', async () => {
    const {getByTestId, navigation} = await renderForgotPassword();

    await fireEvent.press(getByTestId('forgot-back-button'));

    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });
});
