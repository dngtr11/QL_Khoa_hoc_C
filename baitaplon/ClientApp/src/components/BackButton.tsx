import { ArrowLeftOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { useNavigate } from "react-router-dom";

export default function BackButton({ fallback = "/courses" }: { fallback?: string }) {
  const navigate = useNavigate();

  const goBack = () => {
    // React Router tracks the current entry within this tab's app history.
    const index = window.history.state?.idx;
    if (typeof index === "number" && index > 0) {
      navigate(-1);
    } else {
      navigate(fallback, { replace: true });
    }
  };

  return (
    <Button
      htmlType="button"
      icon={<ArrowLeftOutlined />}
      onClick={goBack}
      style={{ marginBottom: 16 }}
    >
      Quay lại
    </Button>
  );
}
