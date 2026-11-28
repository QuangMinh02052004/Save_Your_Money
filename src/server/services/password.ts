import bcrypt from 'bcryptjs'

const COST = 10

export const hashPassword = (plain: string) => bcrypt.hash(plain, COST)
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash)

let dummyHash: Promise<string> | undefined

/**
 * Khi email không tồn tại vẫn so sánh với một hash giả → thời gian phản hồi tương đương,
 * tránh dò email đã đăng ký qua timing.
 */
export async function burnPasswordCheck(plain: string): Promise<false> {
  dummyHash ??= bcrypt.hash('dummy-password-for-timing', COST)
  await bcrypt.compare(plain, await dummyHash)
  return false
}
