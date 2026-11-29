import { useState, useEffect, useCallback } from 'react';

export interface UseOtpCountdownReturn {
  secondsLeft: number;
  canResend: boolean;
  startCooldown: () => void;
  reset: () => void;
  formattedTime: string;
}

export const useOtpCountdown = (cooldownSeconds: number = 60): UseOtpCountdownReturn => {
  const [secondsLeft, setSecondsLeft] = useState<number>(cooldownSeconds);
  const [canResend, setCanResend] = useState<boolean>(false);

  useEffect(() => {
    if (secondsLeft <= 0) {
      setCanResend(true);
      return;
    }

    setCanResend(false);
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [secondsLeft]);

  const startCooldown = useCallback(() => {
    setSecondsLeft(cooldownSeconds);
    setCanResend(false);
  }, [cooldownSeconds]);

  const reset = useCallback(() => {
    setSecondsLeft(0);
    setCanResend(true);
  }, []);

  const minutes = Math.floor(secondsLeft / 60);
  const remainingSeconds = secondsLeft % 60;
  const formattedTime = `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;

  return {
    secondsLeft,
    canResend,
    startCooldown,
    reset,
    formattedTime,
  };
};
