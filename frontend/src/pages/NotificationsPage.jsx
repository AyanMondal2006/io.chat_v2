import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { acceptFriendRequest, getFriendRequests } from "../lib/api";
import {
  BellIcon,
  ClockIcon,
  MessageSquareIcon,
  UserCheckIcon,
} from "lucide-react";
import NoNotificationsFound from "../components/NoNotificationsFound";
import ProfileAvatar from "../components/ProfileAvatar.jsx";
import { getLanguageFlag } from "../lib/flags.jsx";
import { capitialize } from "../lib/utils.js";

const NotificationsPage = () => {
  const queryClient = useQueryClient();

  const {
    data: friendRequests,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["friendRequests"],
    queryFn: getFriendRequests,
  });

  const { mutate: acceptRequestMutation, isPending } = useMutation({
    mutationFn: acceptFriendRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["friendRequests"] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
    },
  });

  const incomingRequests =
    friendRequests?.incomingReqs?.filter((request) => request?.sender) ?? [];
  const acceptedRequests =
    friendRequests?.acceptedReqs?.filter((request) => request?.recipient) ?? [];

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="container mx-auto max-w-4xl space-y-8">
        <header className="border-b border-base-300/70 pb-4">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Activity & requests
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Notifications
          </h1>
        </header>

        {isError ? (
          <p role="alert" className="panel text-error">
            Notifications unavailable.{" "}
            <button className="link" onClick={() => refetch()}>
              Retry
            </button>
          </p>
        ) : isLoading ? (
          <div className="flex justify-center py-12">
            <span className="loading loading-spinner loading-lg text-primary" />
          </div>
        ) : (
          <>
            {incomingRequests.length > 0 && (
              <section className="space-y-4">
                <h2 className="flex items-center gap-2 text-xl font-semibold">
                  <UserCheckIcon className="h-5 w-5 text-primary" />
                  Friend Requests
                  <span className="badge badge-primary ml-1">
                    {incomingRequests.length}
                  </span>
                </h2>

                <div className="space-y-3">
                  {incomingRequests.map((request) => (
                    <div
                      key={request._id}
                      className="panel flex flex-wrap items-center justify-between gap-4 transition hover:border-primary/40"
                    >
                      <div className="flex items-center gap-3.5">
                        <ProfileAvatar
                          src={request.sender.profilePic}
                          name={request.sender.fullName}
                          className="size-14 text-base ring-2 ring-base-300"
                        />
                        <div>
                          <h3 className="font-semibold">
                            {request.sender.fullName}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {request.sender.nativeLanguage && (
                              <span className="badge badge-secondary badge-outline badge-sm gap-1 px-2 py-2.5">
                                {getLanguageFlag(request.sender.nativeLanguage)}
                                Native:{" "}
                                {capitialize(request.sender.nativeLanguage)}
                              </span>
                            )}
                            {request.sender.learningLanguage && (
                              <span className="badge badge-outline badge-sm gap-1 px-2 py-2.5">
                                {getLanguageFlag(request.sender.learningLanguage)}
                                Learning:{" "}
                                {capitialize(request.sender.learningLanguage)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        className="btn btn-primary btn-sm rounded-xl px-4"
                        onClick={() => acceptRequestMutation(request._id)}
                        disabled={isPending}
                      >
                        Accept
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {acceptedRequests.length > 0 && (
              <section className="space-y-4">
                <h2 className="flex items-center gap-2 text-xl font-semibold">
                  <BellIcon className="h-5 w-5 text-success" />
                  New Connections
                </h2>

                <div className="space-y-3">
                  {acceptedRequests.map((notification) => (
                    <div
                      key={notification._id}
                      className="panel flex flex-wrap items-center gap-3.5"
                    >
                      <ProfileAvatar
                        src={notification.recipient.profilePic}
                        name={notification.recipient.fullName}
                        className="size-11 text-sm ring-2 ring-base-300"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold">
                          {notification.recipient.fullName}
                        </h3>
                        <p className="my-0.5 text-sm text-base-content/75">
                          {notification.recipient.fullName} accepted your friend
                          request
                        </p>
                        <p className="flex items-center text-xs text-base-content/55">
                          <ClockIcon className="mr-1 h-3 w-3" />
                          Recently
                        </p>
                      </div>
                      <div className="badge badge-success badge-outline gap-1 px-2.5 py-3">
                        <MessageSquareIcon className="h-3 w-3" />
                        New Friend
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {incomingRequests.length === 0 && acceptedRequests.length === 0 && (
              <NoNotificationsFound />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
