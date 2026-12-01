import { base64ToBlob, compressImage, type LocalImage } from '@/lib/image/process'
import { isNative } from '@/lib/platform'

/** App Android/iOS: dùng máy quét tài liệu của hệ điều hành (tự nhận mép, tự chụp, nắn thẳng). */
export const hasNativeScanner = (): boolean => isNative()

/** null = người dùng huỷ. */
export async function scanWithNativeScanner(max: number): Promise<LocalImage[] | null> {
  const { DocumentScanner, ResponseType, ScanDocumentResponseStatus } = await import('@capgo/capacitor-document-scanner')
  const res = await DocumentScanner.scanDocument({
    maxNumDocuments: max,
    responseType: ResponseType.Base64,
    letUserAdjustCrop: true,
    croppedImageQuality: 90,
  })
  if (res.status === ScanDocumentResponseStatus.Cancel) return null
  return Promise.all((res.scannedImages ?? []).slice(0, max).map((b64) => compressImage(base64ToBlob(b64))))
}
