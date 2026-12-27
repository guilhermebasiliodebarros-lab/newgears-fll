// Linking a password to an existing OAuth user can reset Firebase's email
// verification. Never claim an alias (or open the private workspace) until
// the account is verified again. Only the chosen alias may be remembered.
export async function activateUsername({account, username, password, linkPassword, refreshAccount, sendConfirmation, claim, isCurrentAccount, onPasswordLinked = () => {}}) {
  const ensureCurrent = () => {
    if (!account || !isCurrentAccount(account)) throw Error('Sua sessão mudou. Entre novamente para continuar.');
  };
  const verification = async (send) => {
    ensureCurrent();
    let sent = false;
    if (send) {
      try { await sendConfirmation(account); sent = true; } catch { /* The user can resend from verification screen. */ }
      ensureCurrent();
    }
    return { status: 'verification-required', sent };
  };
  ensureCurrent();
  if (!account.emailVerified) return verification(false);
  const needsPassword = !account.providerData.some(provider => provider.providerId === 'password');
  if (needsPassword) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw Error('Crie uma senha com 8 a 128 caracteres.');
    try { await linkPassword(account, password); }
    catch { throw Error('Não foi possível vincular a senha. Entre novamente pela conta antiga antes de tentar.'); }
    ensureCurrent();
    onPasswordLinked();
  }
  await refreshAccount(account);
  ensureCurrent();
  if (!account.emailVerified) return verification(needsPassword);
  try {
    const result = await claim(account, username);
    ensureCurrent();
    return { status: 'claimed', username: result.username };
  } catch (error) {
    if (error.status !== 401) throw error;
    await refreshAccount(account);
    ensureCurrent();
    if (!account.emailVerified) return verification(needsPassword);
    // No weakening of the server's token freshness, verification or role checks.
    throw Error('Sua conta precisa de uma nova sessão. Saia e entre pela opção de ativação da conta antiga; a senha vinculada e o usuário escolhido foram preservados.');
  }
}
