// Source: docs/guides/how-to/control-when-a-promise-settles.md
import tap from "tap";
import sinon from "sinon";

function createLoader(fetchItem) {
  const state = { loading: false, item: null };

  async function load() {
    state.loading = true;
    try {
      state.item = await fetchItem();
    } finally {
      state.loading = false;
    }
  }

  return { state, load };
}

tap.test("shows the item when the request finishes", async (t) => {
  const request = sinon.promise();
  const loader = createLoader(sinon.stub().returns(request));

  const load = loader.load();
  await Promise.resolve();
  t.same(loader.state, { loading: true, item: null });

  request.resolve("map");
  await load;
  t.same(loader.state, { loading: false, item: "map" });
});

tap.test("clears the loading state when the request fails", async (t) => {
  const request = sinon.promise();
  const loader = createLoader(sinon.stub().returns(request));
  const error = new Error("offline");

  const load = loader.load();
  const rejected = t.rejects(load, error);
  await Promise.resolve();
  t.same(loader.state, { loading: true, item: null });

  request.reject(error);
  await rejected;
  t.same(loader.state, { loading: false, item: null });
});
