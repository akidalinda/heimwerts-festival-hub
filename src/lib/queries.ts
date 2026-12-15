import { queryOptions } from "@tanstack/react-query";
import { getMyAccess, listPeople } from "./access.functions";
import { getArtist, getMyArtist, listAllArtists, listArtists } from "./artists.functions";
import { getContent, listAllNews, listContentRows, listNews } from "./content.functions";
import { listEvents, listPublicEvents } from "./events.functions";
import { listReminders } from "./reminders.functions";
import { listTasks } from "./tasks.functions";

export const contentQuery = (groups: string[]) =>
  queryOptions({
    queryKey: ["content", ...groups],
    queryFn: () => getContent({ data: { groups } }),
    staleTime: 60_000,
  });
export const newsQuery = queryOptions({ queryKey: ["news"], queryFn: () => listNews(), staleTime: 60_000 });
export const publicEventsQuery = queryOptions({
  queryKey: ["events", "public"],
  queryFn: () => listPublicEvents(),
  staleTime: 60_000,
});
export const artistsQuery = queryOptions({
  queryKey: ["artists", "public"],
  queryFn: () => listArtists(),
  staleTime: 60_000,
});
export const artistQuery = (id: string) =>
  queryOptions({ queryKey: ["artists", "public", id], queryFn: () => getArtist({ data: { id } }) });

export const accessQuery = queryOptions({ queryKey: ["access"], queryFn: () => getMyAccess() });
export const peopleQuery = queryOptions({ queryKey: ["people"], queryFn: () => listPeople() });
export const tasksQuery = queryOptions({ queryKey: ["tasks"], queryFn: () => listTasks() });
export const eventsQuery = queryOptions({ queryKey: ["events", "all"], queryFn: () => listEvents() });
export const remindersQuery = queryOptions({ queryKey: ["reminders"], queryFn: () => listReminders() });
export const myArtistQuery = queryOptions({ queryKey: ["artists", "mine"], queryFn: () => getMyArtist() });
export const allArtistsQuery = queryOptions({ queryKey: ["artists", "all"], queryFn: () => listAllArtists() });
export const contentRowsQuery = queryOptions({ queryKey: ["content-rows"], queryFn: () => listContentRows() });
export const allNewsQuery = queryOptions({ queryKey: ["news", "all"], queryFn: () => listAllNews() });
