import UploadFiltrationPage from "../../../../components/filtration/upload/UploadFiltrationPage";

export default async function UploadPage({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string }>;
}) {
  const { sample } = await searchParams;
  return <UploadFiltrationPage loadExample={sample === "1"} />;
}
