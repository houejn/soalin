import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ExamCreateForm } from "../components/ExamCreateForm";
import { PageHeading } from "../components/PageHeading";
import { Loading } from "../components/Feedback";

export function CreateExamPage() {
  const { profile } = useAuth();
  if (!profile) return <Loading />;

  return (
    <div>
      <PageHeading
        title="Buat soal"
        actions={
          <Link className="button" to="/">
            Batal
          </Link>
        }
      />
      <ExamCreateForm profile={profile} />
    </div>
  );
}
