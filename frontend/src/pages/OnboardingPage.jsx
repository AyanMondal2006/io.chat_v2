import { useState } from "react";
import useAuthUser from "../hooks/useAuthUser";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { completeOnboarding, getRandomAvatar } from "../lib/api.js";
import {
  LoaderIcon,
  CameraIcon,
  ShuffleIcon,
  MapPinIcon,
  ArrowRightIcon,
  SparklesIcon,
} from "lucide-react";
import BrandLogo from "../components/BrandLogo.jsx";
import ThemeSelector from "../components/ThemeSelector.jsx";
import { LANGUAGES } from "../constants/index.js";

const OnboardingPage = () => {
  const { authUser } = useAuthUser();
  const queryClient = useQueryClient();

  const [formState, setFormState] = useState({
    fullName: authUser?.fullName || "",
    bio: authUser?.bio || "",
    nativeLanguage: authUser?.nativeLanguage || "",
    learningLanguage: authUser?.learningLanguage || "",
    location: authUser?.location || "",
    profilePic: authUser?.profilePic || "",
  });

  const [isAvatarLoading, setIsAvatarLoading] = useState(false);

  const { mutate: onboardingMutation, isPending } = useMutation({
    mutationFn: completeOnboarding,
    onSuccess: () => {
      toast.success("Profile onboarded successfully");
      queryClient.invalidateQueries({ queryKey: ["authUser"] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Onboarding failed");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onboardingMutation(formState);
  };

  const handleRandomAvatar = async () => {
    try {
      setIsAvatarLoading(true);
      const data = await getRandomAvatar();
      if (data?.avatarUrl) {
        setFormState((prev) => ({
          ...prev,
          profilePic: data.avatarUrl,
        }));
        toast.success("Random avatar generated!");
      } else {
        throw new Error("No avatar returned from server");
      }
    } catch (error) {
      console.warn(
        "Backend avatar endpoint failed, using client fallback:",
        error,
      );
      const randomSeed = Math.random().toString(36).substring(7);
      const fallbackUrl = `https://api.dicebear.com/7.x/adventurer/svg?seed=${randomSeed}`;
      setFormState((prev) => ({
        ...prev,
        profilePic: fallbackUrl,
      }));
      toast.success("Random avatar generated!");
    } finally {
      setIsAvatarLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-base-200 px-4 py-6 sm:py-10">
      <div className="mx-auto mb-6 flex max-w-3xl items-center justify-between">
        <BrandLogo size="md" withLink={false} />
        <ThemeSelector />
      </div>

      <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-3xl border border-base-300 bg-base-100 shadow-xl">
        <div className="border-b border-base-300 bg-gradient-to-br from-primary/10 via-base-100 to-base-100 px-6 py-7 text-center sm:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <SparklesIcon className="size-3.5" />
            Step 2 of 2 · Language Profile
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Complete Your Profile
          </h1>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-base-content/70">
            Tell learners what you speak and what you want to practice so
            io.chat can match you with compatible partners.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6 sm:p-8">
          {/* PROFILE PIC CONTAINER */}
          <div className="flex flex-col items-center justify-center space-y-4 rounded-2xl border border-base-300/80 bg-base-200/50 p-5">
            <div className="size-28 overflow-hidden rounded-full bg-base-300 ring-4 ring-base-100 shadow-md">
              {formState.profilePic ? (
                <img
                  src={formState.profilePic}
                  alt="Profile Preview"
                  className="h-full w-full object-cover"
                  onError={() => {
                    toast.error("Unable to load this avatar image");
                  }}
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <CameraIcon className="size-10 text-base-content/40" />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleRandomAvatar}
              disabled={isAvatarLoading}
              className="btn btn-outline btn-sm rounded-full"
            >
              {isAvatarLoading ? (
                <LoaderIcon className="size-4 animate-spin" />
              ) : (
                <ShuffleIcon className="size-4" />
              )}
              {isAvatarLoading ? "Generating..." : "Generate Random Avatar"}
            </button>
          </div>

          {/* FULL NAME & LOCATION */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="form-control">
              <label className="label" htmlFor="onboard-fullName">
                <span className="label-text font-semibold">Full Name</span>
              </label>
              <input
                id="onboard-fullName"
                type="text"
                name="fullName"
                value={formState.fullName}
                onChange={(e) =>
                  setFormState({ ...formState, fullName: e.target.value })
                }
                className="input input-bordered w-full rounded-xl"
                placeholder="Your full name"
              />
            </div>

            <div className="form-control">
              <label className="label" htmlFor="onboard-location">
                <span className="label-text font-semibold">Location</span>
              </label>
              <div className="relative">
                <MapPinIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-base-content/55" />
                <input
                  id="onboard-location"
                  type="text"
                  name="location"
                  value={formState.location}
                  onChange={(e) =>
                    setFormState({ ...formState, location: e.target.value })
                  }
                  className="input input-bordered w-full rounded-xl pl-10"
                  placeholder="City, Country"
                />
              </div>
            </div>
          </div>

          {/* LANGUAGES */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="form-control">
              <label className="label" htmlFor="onboard-native">
                <span className="label-text font-semibold">
                  Native Language
                </span>
              </label>
              <select
                id="onboard-native"
                name="nativeLanguage"
                value={formState.nativeLanguage}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    nativeLanguage: e.target.value,
                  })
                }
                className="select select-bordered w-full rounded-xl"
              >
                <option value="">Select your native Language</option>
                {LANGUAGES.map((lang) => (
                  <option key={`native-${lang}`} value={lang.toLowerCase()}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="onboard-learning">
                <span className="label-text font-semibold">
                  Learning Language
                </span>
              </label>
              <select
                id="onboard-learning"
                name="learningLanguage"
                value={formState.learningLanguage}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    learningLanguage: e.target.value,
                  })
                }
                className="select select-bordered w-full rounded-xl"
              >
                <option value="">Select language you're learning</option>
                {LANGUAGES.map((lang) => (
                  <option key={`learning-${lang}`} value={lang.toLowerCase()}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* BIO */}
          <div className="form-control">
            <label className="label" htmlFor="onboard-bio">
              <span className="label-text font-semibold">Bio</span>
            </label>
            <textarea
              id="onboard-bio"
              name="bio"
              value={formState.bio}
              onChange={(e) =>
                setFormState({ ...formState, bio: e.target.value })
              }
              className="textarea textarea-bordered h-24 rounded-xl"
              placeholder="Tell others about yourself and your language learning goals"
            />
          </div>

          <button
            className="btn btn-primary w-full rounded-xl"
            disabled={isPending}
            type="submit"
          >
            {!isPending ? (
              <>
                Complete Onboarding
                <ArrowRightIcon className="size-4" />
              </>
            ) : (
              <>
                <LoaderIcon className="size-4 animate-spin" />
                Onboarding...
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default OnboardingPage;
