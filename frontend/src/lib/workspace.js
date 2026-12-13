import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { axiosInstance } from "./axios.js";

export const api = async (method, url, data, config = {}) =>
  (await axiosInstance.request({ method, url, data, ...config })).data;
export const errorMessage = (error) =>
  error?.response?.data?.message || "Request failed. Please try again.";
export function useSaveEntry() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (row) => api("post", "/workspace/entries", row),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["entries"] });
      toast.success("Saved to your workspace.");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
}
export function usePreferences() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (fields) => api("patch", "/workspace/preferences", fields),
    onSuccess: (data) => client.setQueryData(["authUser"], data),
    onError: (err) => toast.error(errorMessage(err)),
  });
}
export const topics = {
  technology: "Technology",
  ai: "Artificial intelligence",
  science: "Science",
  space: "Space and astronomy",
  business: "Business",
  finance: "Finance",
  education: "Education",
  careers: "Careers and internships",
  sports: "Sports",
  entertainment: "Entertainment",
  health: "Health",
  politics: "Politics",
  nation: "National news",
  world: "International news",
};
